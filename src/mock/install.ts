import { installMockBridge } from './bridge'
import { mockDispatch } from './router'
import { getMockState, MOCK_TOKEN, resetMockState } from './state'

export function installMock(): void {
  installMockBridge({
    token: MOCK_TOKEN,
    dispatch: mockDispatch,
    photoUrl: (fileName) => getMockState().mai2Photos.find((p) => p.fileName === fileName)?.dataUri ?? '',
    portraitUrl: () => getMockState().mai2Portrait.dataUri,
    reset: () => {
      resetMockState()
    },
  })
}
