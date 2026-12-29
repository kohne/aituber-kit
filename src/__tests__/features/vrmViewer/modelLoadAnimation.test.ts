import * as THREE from 'three'

jest.mock('@pixiv/three-vrm', () => ({
  VRMLoaderPlugin: class {},
  VRMUtils: { rotateVRM0: jest.fn(), deepDispose: jest.fn() },
}))
jest.mock(
  '@/lib/VRMLookAtSmootherLoaderPlugin/VRMLookAtSmootherLoaderPlugin',
  () => ({ VRMLookAtSmootherLoaderPlugin: class {} })
)
jest.mock('@/features/emoteController/emoteController', () => ({
  EmoteController: class {},
}))
jest.mock('@/features/lipSync/lipSync', () => ({ LipSync: class {} }))
jest.mock('@/features/stores/settings', () => ({
  __esModule: true,
  default: { getState: () => ({ poseConfigs: [] }) },
}))

const mockLoadPoseFromJSON = jest.fn()
jest.mock('@/lib/VRMAnimation/loadPoseFromJSON', () => ({
  loadPoseFromJSON: (...args: unknown[]) => mockLoadPoseFromJSON(...args),
}))
const mockLoadVRMAnimation = jest.fn()
jest.mock('@/lib/VRMAnimation/loadVRMAnimation', () => ({
  loadVRMAnimation: (...args: unknown[]) => mockLoadVRMAnimation(...args),
}))

import { Model } from '@/features/vrmViewer/model'
import { VRMAnimation } from '@/lib/VRMAnimation/VRMAnimation'

const REST_HIPS_Y = 1

/** 腰のX位置が常に x、高さが restHipsPosition のままのアニメーション */
function createAnimation(x: number): VRMAnimation {
  const animation = new VRMAnimation()
  animation.duration = 10
  animation.restHipsPosition.set(0, 1, 0)
  animation.humanoidTracks.translation.set(
    'hips',
    new THREE.VectorKeyframeTrack('hips.position', [0, 10], [x, 1, 0, x, 1, 0])
  )
  return animation
}

function createModel() {
  ;(global as any).AudioContext = class {}

  const scene = new THREE.Object3D()
  const hips = new THREE.Object3D()
  hips.name = 'Normalized_hips'
  hips.position.set(0, REST_HIPS_Y, 0)
  scene.add(hips)

  const model = new Model(new THREE.Object3D())
  model.vrm = {
    scene,
    meta: { metaVersion: '1' },
    humanoid: {
      getNormalizedBoneNode: (name: string) => (name === 'hips' ? hips : null),
      normalizedRestPose: { hips: { position: [0, REST_HIPS_Y, 0] } },
    },
  } as unknown as Model['vrm']
  model.mixer = new THREE.AnimationMixer(scene)

  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      model.mixer!.update(1 / 60)
    }
  }
  return { model, hips, advance }
}

describe('Model.loadAnimation', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('最初のアニメーションはフェードせずに再生する', async () => {
    const { model, hips, advance } = createModel()

    await model.loadAnimation(createAnimation(2))
    advance(1 / 60)

    expect(hips.position.x).toBeCloseTo(2)
  })

  it('再生中の動きと混ざらず、新しいアニメーションだけになる', async () => {
    const { model, hips, advance } = createModel()
    await model.loadAnimation(createAnimation(0))
    advance(2)

    await model.loadAnimation(createAnimation(4))
    advance(0.25)
    // 切り替えの途中は滑らかに移る
    expect(hips.position.x).toBeGreaterThan(0)
    expect(hips.position.x).toBeLessThan(4)

    advance(0.75)
    expect(hips.position.x).toBeCloseTo(4)
  })

  it('続けて読み込んでも最後のアニメーションだけになる', async () => {
    const { model, hips, advance } = createModel()
    await model.loadAnimation(createAnimation(0))
    advance(2)

    await model.loadAnimation(createAnimation(4))
    advance(0.2)
    await model.loadAnimation(createAnimation(-3))
    advance(1)

    expect(hips.position.x).toBeCloseTo(-3)
  })

  it('ポーズ中に読み込むとポーズを解除して切り替える', async () => {
    const { model, hips, advance } = createModel()
    await model.loadAnimation(createAnimation(0))
    advance(2)
    mockLoadPoseFromJSON.mockResolvedValue(createAnimation(9))
    mockLoadVRMAnimation.mockResolvedValue(createAnimation(0))
    await model.poseManager.applyPose(model, 'think', {
      id: 'think',
      json: '/poses/think.json',
    })
    advance(1)
    expect(model.poseManager.isActive).toBe(true)

    await model.loadAnimation(createAnimation(4))
    advance(1)

    expect(model.poseManager.isActive).toBe(false)
    expect(hips.position.x).toBeCloseTo(4)
  })

  it('腰が動いている最中に読み込んでも移動量が変わらない', async () => {
    const { model, hips, advance } = createModel()
    await model.loadAnimation(createAnimation(0))
    advance(1)
    hips.position.y = 0.5

    await model.loadAnimation(createAnimation(4))
    advance(1)

    expect(hips.position.x).toBeCloseTo(4)
    expect(hips.position.y).toBeCloseTo(REST_HIPS_Y)
  })
})
