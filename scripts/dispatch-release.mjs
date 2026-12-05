// Dispatch the Release workflow for a tag. The token comes from the OS
// credential helper and never touches a file in the project.
import { execFileSync } from "node:child_process";

const tag = process.argv[2] || "v2.0.2";

const cred = execFileSync("git", ["credential", "fill"], {
  input: "protocol=https\nhost=github.com\n\n",
  env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  encoding: "utf8",
});
const token = cred.match(/^password=(.*)$/m)?.[1];
if (!token) throw new Error("no credential for github.com");

const res = await fetch(
  "https://api.github.com/repos/julienvinciguerra-wq/Room/actions/workflows/release.yml/dispatches",
  {
    method: "POST",
    headers: {
      authorization: "token " + token,
      accept: "application/vnd.github+json",
      "user-agent": "tidy",
      "content-type": "application/json",
    },
    body: JSON.stringify({ ref: "main", inputs: { tag } }),
  },
);
console.log(res.status, res.status === 204 ? "dispatched " + tag : await res.text());
