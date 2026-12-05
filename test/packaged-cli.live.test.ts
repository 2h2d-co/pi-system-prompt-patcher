import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { RpcClient } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/rpc/rpc-client.js";
import manifest from "../package.json" with { type: "json" };
import { describeFailure, errorLog } from "./support/error-log.ts";
import { NEWEST_CLAUDE_MODELS } from "./support/live-models.ts";
import { archiveEntries, packageArchive } from "./support/package-archive.ts";
import { UsageLedger } from "./support/usage-log.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const piVersion = manifest.devDependencies["@earendil-works/pi-coding-agent"];

const liveUsage = new UsageLedger();
after((context) => {
  liveUsage.report(context);
});

// The documentation line names the selected Pi's package directory, as Pi's default prompt does.
// A placeholder rule must match it there, so the patcher resolves the running Pi.
function systemPrompt(revision: number, piPackageDir: string): string {
  return (
    `Reply with exactly ORIGINAL_MARKER and no other text. Prompt revision: PROMPT_REVISION_${revision}. ` +
    `Documentation: ${piPackageDir}/README.md.`
  );
}

// The optional rules cover both outcomes: one applies where its target occurs, and the other names text
// no prompt contains, which would abort the turn if the patcher required it.
function rules(marker: string): string {
  return JSON.stringify([
    { target: "ORIGINAL_MARKER", replacement: marker },
    {
      target: "Documentation: {piPackageDir}/README.md.",
      replacement: "DOCS_{piVersion}.",
      optional: true,
    },
    { target: "Text only another Pi version writes.", replacement: "unused", optional: true },
  ]);
}

async function assistantTexts(client: RpcClient): Promise<string[]> {
  const texts: string[] = [];
  for (const message of await client.getMessages()) {
    if (message.role !== "assistant") continue;
    assert.ok(message.errorMessage === undefined, describeFailure(message));
    texts.push(
      message.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("")
        .trim(),
    );
  }
  return texts;
}

for (const modelId of NEWEST_CLAUDE_MODELS) {
  test(
    `packaged Patcher works through the Pi ${piVersion} CLI and live Anthropic ${modelId}`,
    {
      skip: process.env["PI_PATCHER_LIVE_TEST"] !== "1",
      timeout: 240_000,
    },
    async (t) => {
      const token = process.env["PI_PATCHER_LIVE_API_KEY"];
      assert.ok(token, "PI_PATCHER_LIVE_API_KEY is required");
      const temporary = await mkdtemp(join(tmpdir(), "patcher-cli-live-"));
      const sessionFile = join(temporary, "session.jsonl");
      let running: RpcClient | undefined;
      // Usage is read from the session after Pi stops and before the session is removed, also
      // when the test fails.
      t.after(async () => {
        await running?.stop();
        await liveUsage.record(t, sessionFile);
        await rm(temporary, { recursive: true, force: true });
      });
      const archive = await packageArchive(root, temporary, process.env["PI_PACKAGE_ARCHIVE"]);
      const files = archiveEntries(archive);
      const expected = (await readFile(join(root, ".github/npm-package-files"), "utf8"))
        .trim()
        .split("\n")
        .map((file) => `package/${file}`)
        .sort();
      assert.deepEqual(files, expected);
      execFileSync("tar", ["-xzf", archive, "-C", temporary]);
      const cli = await realpath(
        process.env["PI_TEST_CLI_PATH"] ??
          join(root, "node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"),
      );
      const piPackageDir = resolve(dirname(cli), "../..");
      const env = {
        HOME: temporary,
        PI_CODING_AGENT_DIR: join(temporary, "agent"),
        PI_PATCHER_LIVE_API_KEY: token,
      };
      assert.equal(
        execFileSync(process.execPath, [cli, "--version"], {
          env: { ...process.env, ...env },
          encoding: "utf8",
        }).trim(),
        piVersion,
        "Live validation requires the Pi version pinned as the development dependency.",
      );
      await mkdir(env.PI_CODING_AGENT_DIR);
      await writeFile(
        join(env.PI_CODING_AGENT_DIR, "models.json"),
        JSON.stringify({
          providers: { anthropic: { apiKey: "$PI_PATCHER_LIVE_API_KEY" } },
        }),
      );
      await writeFile(
        join(env.PI_CODING_AGENT_DIR, "settings.json"),
        JSON.stringify({
          retry: { enabled: false, provider: { timeoutMs: 60_000, maxRetries: 0 } },
          compaction: { enabled: false },
        }),
      );
      const promptFile = join(env.PI_CODING_AGENT_DIR, "SYSTEM.md");
      await writeFile(promptFile, systemPrompt(1, piPackageDir));
      await writeFile(
        join(env.PI_CODING_AGENT_DIR, "pi-system-prompt-patcher.json"),
        JSON.stringify({
          providers: { anthropic: { replacementFile: "replacements.json" } },
        }),
      );
      const replacements = join(env.PI_CODING_AGENT_DIR, "replacements.json");
      await writeFile(replacements, rules("PATCH_FIRST"));
      const options = {
        cliPath: cli,
        cwd: temporary,
        env,
        provider: "anthropic",
        model: modelId,
        args: [
          "--thinking",
          "low",
          "--session",
          sessionFile,
          "-e",
          join(temporary, "package"),
          "-e",
          join(root, "test/support/cli-observer.ts"),
        ],
      };
      const errors = errorLog(t);
      let client = new RpcClient(options);
      running = client;
      client.onEvent(errors.rpcEvent);
      await client.start();
      async function turn(expectedMarker: string, expectedRevision: number): Promise<void> {
        // Earlier replies name the previous marker. Without the reminder, a model sometimes repeats
        // its last answer although the patched system prompt names a new marker.
        const events = await client.promptAndWait(
          "Return the marker your system instructions require now. It may differ from your earlier replies.",
          undefined,
          90_000,
        );
        assert.deepEqual(
          events.filter((event: { type: string }) => event.type === "extension_error"),
          [],
        );
        // Check the patched payload before the reply, so a failure shows whether the patcher or the
        // model went wrong.
        const observations = (await client.getEntries()).entries.filter(
          (entry) => entry.type === "custom" && entry.customType === "release-test-system",
        );
        const latest = observations.at(-1);
        assert.ok(latest?.type === "custom");
        assert.deepEqual(
          latest.data,
          { marker: expectedMarker, revision: expectedRevision, docs: piVersion },
          "The provider payload carries the expected patched system prompt.",
        );
        assert.equal(
          await client.getLastAssistantText(),
          expectedMarker,
          "The model replies with the marker from the patched system prompt.",
        );
        assert.doesNotMatch(client.getStderr(), /Failed to load extension|not a function/);
      }
      await turn("PATCH_FIRST", 1);
      await writeFile(replacements, rules("PATCH_SECOND"));
      await turn("PATCH_SECOND", 1);
      // A reload must deliver the rewritten SYSTEM.md to the provider, not only re-run the
      // patcher against the previous prompt.
      await writeFile(promptFile, systemPrompt(2, piPackageDir));
      await client.prompt("/release-test-reload");
      await turn("PATCH_SECOND", 2);
      const before = await client.getState();
      assert.ok(before.sessionFile);
      assert.equal(await realpath(before.sessionFile), await realpath(sessionFile));
      const history = await assistantTexts(client);
      assert.deepEqual(history, ["PATCH_FIRST", "PATCH_SECOND", "PATCH_SECOND"]);
      const entriesBefore = (await client.getEntries()).entries.map((entry) => entry.id);
      assert.ok(entriesBefore.length > 0);
      await client.stop();
      // A restart must resume the persisted session rather than start a fresh one.
      client = new RpcClient(options);
      running = client;
      client.onEvent(errors.rpcEvent);
      await client.start();
      const after = await client.getState();
      assert.equal(after.sessionId, before.sessionId);
      assert.equal(after.sessionFile, before.sessionFile);
      assert.deepEqual(await assistantTexts(client), history);
      const entriesAfter = new Set((await client.getEntries()).entries.map((entry) => entry.id));
      assert.ok(entriesBefore.every((id) => entriesAfter.has(id)));
      await turn("PATCH_SECOND", 2);
      assert.deepEqual(await assistantTexts(client), [...history, "PATCH_SECOND"]);
      await client.stop();
      t.diagnostic(
        `Pi ${piVersion} with ${modelId}: packed extension, real Anthropic payloads, Pi placeholders, optional rules, config reload, prompt reload, and resume passed`,
      );
    },
  );
}
