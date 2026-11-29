declare global {
  var claude: object | undefined
}

export const claudeRuntime = (): object | undefined => globalThis.claude

export const runsAsClaudeArtifact = (): boolean => claudeRuntime() !== undefined
