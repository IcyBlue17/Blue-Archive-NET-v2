/**
 * Field specs for CHUNITHM `chusan_user_game_option`, ported from the old
 * frontend (src/lib/chu3UserOption.ts + texts.ts chu3UserOption).
 * `choices` index is the stored value.
 */
export type OptionControl = 'range' | 'select' | 'switch' | 'number'
export type OptionGroup = 'play' | 'display' | 'judge' | 'sound' | 'music' | 'extra'

export interface OptionField {
  key: string
  group: OptionGroup
  control: OptionControl
  min?: number
  max?: number
  name: [string, string]
  choices?: Array<[string, string]>
  format?: (v: number) => string
}

const speed = (v: number) => (v >= 61 ? 'SONIC' : v < 55 ? (v / 4 + 1).toFixed(2) : String(v - 40))
const offset = (v: number) => ((v - 20) / 2).toFixed(1)
const pct = (max: number) => (v: number) => `${Math.round((v / max) * 100)}%`

const OFF_ON: Array<[string, string]> = [['关', 'Off'], ['开', 'On']]
const JUDGE_DISPLAY: Array<[string, string]> = [['关', 'Off'], ['开', 'On'], ['简略', 'Simple'], ['详细', 'Detailed']]

export const CHU3_OPTION_GROUPS: Array<[OptionGroup, string, string]> = [
  ['play', '游玩', 'Play'],
  ['display', '画面', 'Display'],
  ['judge', '判定显示', 'Judge display'],
  ['sound', '音效', 'Sound'],
  ['music', '选曲', 'Song select'],
  ['extra', '扩展字段', 'Extra'],
]

export const CHU3_OPTION_FIELDS: OptionField[] = [
  { key: 'speed', group: 'play', control: 'range', min: 0, max: 61, name: ['流速（60Hz）', 'Speed (60Hz)'], format: speed },
  { key: 'speed_120', group: 'play', control: 'range', min: 0, max: 61, name: ['流速（120Hz）', 'Speed (120Hz)'], format: speed },
  { key: 'fieldWallPosition', group: 'play', control: 'range', min: 0, max: 10, name: ['挡板位置（60Hz）', 'Wall position (60Hz)'] },
  { key: 'fieldWallPosition_120', group: 'play', control: 'range', min: 0, max: 10, name: ['挡板位置（120Hz）', 'Wall position (120Hz)'] },
  { key: 'playTimingOffset', group: 'play', control: 'range', min: 0, max: 40, name: ['演奏偏移（60Hz）', 'Play offset (60Hz)'], format: offset },
  { key: 'playTimingOffset_120', group: 'play', control: 'range', min: 0, max: 40, name: ['演奏偏移（120Hz）', 'Play offset (120Hz)'], format: offset },
  { key: 'judgeTimingOffset', group: 'play', control: 'range', min: 0, max: 40, name: ['判定偏移（60Hz）', 'Judge offset (60Hz)'], format: offset },
  { key: 'judgeTimingOffset_120', group: 'play', control: 'range', min: 0, max: 40, name: ['判定偏移（120Hz）', 'Judge offset (120Hz)'], format: offset },
  { key: 'mirrorFumen', group: 'play', control: 'switch', name: ['镜像', 'Mirror'] },
  { key: 'hardJudge', group: 'play', control: 'switch', name: ['严格判定', 'Hard judge'] },
  { key: 'trackSkip', group: 'play', control: 'select', name: ['跳过曲目', 'Track skip'], choices: OFF_ON },
  { key: 'matching', group: 'play', control: 'select', name: ['匹配', 'Matching'], choices: [['不参加', 'Off'], ['参加', 'On']] },

  { key: 'bgInfo', group: 'display', control: 'select', name: ['场地信息', 'Field info'], choices: [['无', 'None'], ['S', 'S'], ['S+', 'S+'], ['SS', 'SS'], ['SS+', 'SS+'], ['SSS', 'SSS'], ['SSS+', 'SSS+'], ['个人最好', 'Personal best']] },
  { key: 'fieldColor', group: 'display', control: 'select', name: ['场地颜色', 'Field color'], choices: [['默认', 'Default'], ['红', 'Red'], ['蓝', 'Blue'], ['绿', 'Green'], ['黄', 'Yellow'], ['紫', 'Purple'], ['粉', 'Pink'], ['白', 'White']] },
  { key: 'guideLine', group: 'display', control: 'select', name: ['引导线', 'Guide line'], choices: [['默认', 'Default'], ['样式 1', 'Style 1'], ['样式 2', 'Style 2'], ['样式 3', 'Style 3'], ['样式 4', 'Style 4'], ['样式 5', 'Style 5']] },
  { key: 'judgePos', group: 'display', control: 'select', name: ['判定位置', 'Judge position'], choices: [['默认', 'Default'], ['上', 'Top'], ['中', 'Middle'], ['下', 'Bottom'], ['更低', 'Lower']] },
  { key: 'notesThickness', group: 'display', control: 'select', name: ['音符粗细', 'Note thickness'], choices: [['标准', 'Normal'], ['细', 'Thin'], ['粗', 'Thick']] },
  { key: 'categoryDetail', group: 'display', control: 'switch', name: ['分类详情', 'Category detail'] },
  { key: 'rating', group: 'display', control: 'switch', name: ['显示 Rating', 'Show rating'] },
  { key: 'playerLevel', group: 'display', control: 'switch', name: ['显示玩家等级', 'Show player level'] },
  { key: 'privacy', group: 'display', control: 'switch', name: ['隐私', 'Privacy'] },
  { key: 'resultVoiceShort', group: 'display', control: 'switch', name: ['缩短结算语音', 'Short result voice'] },

  { key: 'judgeCritical', group: 'judge', control: 'select', name: ['显示 CRITICAL', 'Show CRITICAL'], choices: JUDGE_DISPLAY },
  { key: 'judgeJustice', group: 'judge', control: 'select', name: ['显示 JUSTICE', 'Show JUSTICE'], choices: JUDGE_DISPLAY },
  { key: 'judgeAttack', group: 'judge', control: 'select', name: ['显示 ATTACK', 'Show ATTACK'], choices: JUDGE_DISPLAY },

  { key: 'headphone', group: 'sound', control: 'range', min: 0, max: 60, name: ['耳机音量', 'Headphone volume'], format: pct(60) },
  { key: 'guideSound', group: 'sound', control: 'range', min: 0, max: 11, name: ['引导音量', 'Guide volume'], format: pct(11) },
  { key: 'soundEffect', group: 'sound', control: 'range', min: 0, max: 11, name: ['判定音量', 'Judge volume'], format: pct(11) },
  { key: 'successTap', group: 'sound', control: 'range', min: 0, max: 11, name: ['TAP 判定音量', 'TAP volume'], format: pct(11) },
  { key: 'successExTap', group: 'sound', control: 'range', min: 0, max: 11, name: ['ExTAP 判定音量', 'ExTAP volume'], format: pct(11) },
  { key: 'successSlideHold', group: 'sound', control: 'range', min: 0, max: 11, name: ['HOLD / SLIDE 音量', 'HOLD / SLIDE volume'], format: pct(11) },
  { key: 'successAir', group: 'sound', control: 'range', min: 0, max: 11, name: ['AIR 判定音量', 'AIR volume'], format: pct(11) },
  { key: 'successFlick', group: 'sound', control: 'range', min: 0, max: 11, name: ['FLICK 判定音量', 'FLICK volume'], format: pct(11) },
  { key: 'successSkill', group: 'sound', control: 'range', min: 0, max: 11, name: ['技能音量', 'Skill volume'], format: pct(11) },
  { key: 'successTapTimbre', group: 'sound', control: 'range', min: 0, max: 10, name: ['TAP 音色', 'TAP timbre'] },
  { key: 'judgeAppendSe', group: 'sound', control: 'select', name: ['追加判定 SE', 'Extra judge SE'], choices: [['关', 'Off'], ['开', 'On'], ['样式 2', 'Style 2'], ['样式 3', 'Style 3']] },

  { key: 'optionSet', group: 'music', control: 'select', name: ['选项档', 'Option set'], choices: [['预设 1', 'Preset 1'], ['预设 2', 'Preset 2'], ['预设 3', 'Preset 3'], ['自定义', 'Custom']] },
  { key: 'selectMusicFilterLv', group: 'music', control: 'number', min: 0, max: 1023, name: ['LEVEL 筛选', 'Level filter'] },
  { key: 'sortMusicFilterLv', group: 'music', control: 'select', name: ['排序顺序', 'Sort order'], choices: [['默认', 'Default'], ['分数', 'Score']] },
  { key: 'sortMusicGenre', group: 'music', control: 'select', name: ['分类排序', 'Category sort'], choices: [['流派', 'Genre'], ['版本', 'Version'], ['曲名', 'Title']] },
]
