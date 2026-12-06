/**
 * Indirection between the API client and the demo-mode mock backend.
 *
 * The mock backend (router + seeded state, ~2k lines of fixtures) is only
 * loaded by `main.tsx` when `VITE_MOCK_DEMO` is set, through a dynamic import,
 * so production bundles never contain the demo fixtures.
 */
export interface MockBridge {
  token: string
  dispatch: (method: string, pathWithQuery: string, body?: unknown) => Promise<unknown>
  photoUrl: (fileName: string) => string
  portraitUrl: () => string
  reset: () => void
}

let bridge: MockBridge | null = null

export function installMockBridge(next: MockBridge): void {
  bridge = next
}

export function getMockBridge(): MockBridge | null {
  return bridge
}
