/**
 * Maps the plain-text error messages AquaDX / SorutoDX return to the UI
 * language. Unknown messages fall through unchanged.
 */
export type ErrorLocale = 'zh' | 'en' | 'ja'

let activeLocale: ErrorLocale = 'zh'

export function setErrorLocale(locale: ErrorLocale): void {
  activeLocale = locale
}

type Entry = [RegExp, (m: RegExpMatchArray) => { zh: string; ja: string }]

const ENTRIES: Entry[] = [
  [/^User with username `(.+)` already exists$/, (m) => ({ zh: `用户名「${m[1]}」已被使用`, ja: `ユーザー名「${m[1]}」は既に使われています` })],
  [/^User with email `(.+)` already exists$/, (m) => ({ zh: `邮箱 ${m[1]} 已注册`, ja: `メールアドレス ${m[1]} は登録済みです` })],
  [/^Username must be at least 2 letters$/, () => ({ zh: '用户名至少 2 个字符', ja: 'ユーザー名は2文字以上にしてください' })],
  [/^Username too long/, () => ({ zh: '用户名最多 32 个字符', ja: 'ユーザー名は32文字以内にしてください' })],
  [/^Username cannot contain spaces$/, () => ({ zh: '用户名不能包含空格', ja: 'ユーザー名に空白は使えません' })],
  [/^Username cannot contain `(.)`/, (m) => ({ zh: `用户名不能包含「${m[1]}」，只能用字母、数字和 _-~.`, ja: `ユーザー名に「${m[1]}」は使えません。英数字と _-~. のみ使えます` })],
  [/^Username cannot be 'user' \+ a number/, () => ({ zh: '“user+数字”格式的用户名为系统保留', ja: '「user＋数字」形式のユーザー名は予約されています' })],
  [/^Username cannot be blank$/, () => ({ zh: '用户名不能为空', ja: 'ユーザー名を入力してください' })],
  [/^Invalid email$/, () => ({ zh: '邮箱格式不正确', ja: 'メールアドレスの形式が正しくありません' })],
  [/^Password must be at least 8 characters$/, () => ({ zh: '密码至少 8 位', ja: 'パスワードは8文字以上にしてください' })],
  [/^Invalid password$/, () => ({ zh: '密码错误', ja: 'パスワードが違います' })],
  [/^User not found$/, () => ({ zh: '用户不存在', ja: 'ユーザーが見つかりません' })],
  [/^Invalid captcha$/, () => ({ zh: '人机验证失败，请重试', ja: '認証に失敗しました。もう一度お試しください' })],
  [/^Captcha verification unavailable$/, () => ({ zh: '人机验证服务暂不可用，请稍后再试', ja: '認証サービスが一時的に利用できません' })],
  [/^Email not verified/, () => ({ zh: '邮箱尚未验证，请先查收验证邮件', ja: 'メールアドレスが未確認です。確認メールをご確認ください' })],
  [/^Email already confirmed$/, () => ({ zh: '邮箱已经验证过了', ja: 'メールアドレスは確認済みです' })],
  [/^Reset request rejected/, () => ({ zh: '重置请求被拒绝，请稍后再试', ja: 'リセット要求が拒否されました。しばらくしてからお試しください' })],
  [/^Token expired$/, () => ({ zh: '链接已过期，请重新申请', ja: 'リンクの有効期限が切れました' })],
  [/^Invalid token$/, () => ({ zh: '登录已失效，请重新登录', ja: 'ログインの有効期限が切れました' })],
  [/^Invalid card ID$/, () => ({ zh: '卡号格式不正确：请输入 20 位数字，或 16 位 FeliCa IDm', ja: 'カード番号が正しくありません（20桁の数字、または16桁のFeliCa IDm）' })],
  [/^Card limit reached$/, () => ({ zh: '已达到可绑定卡片上限', ja: '登録できるカードの上限に達しました' })],
  [/^Card (already bound|linked) to another user$/, () => ({ zh: '这张卡已绑定到其他账号', ja: 'このカードは他のアカウントに登録されています' })],
  [/^Card not found$/, () => ({ zh: '找不到这张卡', ja: 'カードが見つかりません' })],
  [/^Card not linked to user$/, () => ({ zh: '这张卡没有绑定到你的账号', ja: 'このカードはあなたのアカウントに登録されていません' })],
  [/^Account virtual cards cannot be unlinked$/, () => ({ zh: '账号自带的虚拟卡不能解绑', ja: 'アカウントの仮想カードは解除できません' })],
  [/^Game data not found$/, () => ({ zh: '还没有这个游戏的存档', ja: 'このゲームのデータがまだありません' })],
  [/^Keychip already exists$/, () => ({ zh: '这个 Keychip 已被使用', ja: 'このキーチップは既に使われています' })],
  [/^Keychip not found$/, () => ({ zh: '找不到这个 Keychip', ja: 'キーチップが見つかりません' })],
  [/^Exceeds maximum keychip count$/, () => ({ zh: 'Keychip 数量已达上限', ja: 'キーチップの上限に達しました' })],
  [/^Invalid keychip format/, () => ({ zh: 'Keychip 格式不正确：A 加 14 位数字', ja: 'キーチップの形式が正しくありません（A＋14桁の数字）' })],
  [/^You don't have permission to modify keychips$/, () => ({ zh: '你没有修改 Keychip 的权限', ja: 'キーチップを変更する権限がありません' })],
  [/^Invalid region$/, () => ({ zh: '地区无效', ja: '地域が正しくありません' })],
  [/^Image too small$/, () => ({ zh: '图片太小', ja: '画像が小さすぎます' })],
  [/^Image exceeds/, () => ({ zh: '图片太大', ja: '画像が大きすぎます' })],
  [/^Unsupported image format/, () => ({ zh: '只支持 JPEG 或 PNG 图片', ja: 'JPEG または PNG のみ対応しています' })],
  [/^Already a rival$/, () => ({ zh: '已经是Rivals了', ja: '既にライバルです' })],
  [/^(Favorite rival|Rival) list is full$/, () => ({ zh: 'Rivals 最多 3 个', ja: 'ライバルは3人までです' })],
  [/^Cannot add yourself as rival$/, () => ({ zh: '不能把自己加为Rivals', ja: '自分をライバルに追加することはできません' })],
  [/^Already favorite$/, () => ({ zh: '已在收藏中', ja: '既にお気に入りです' })],
  [/^Leave current (team|circle) first$/, () => ({ zh: '请先退出当前团队', ja: '先に現在のチームを抜けてください' })],
  [/^Only leader can manage team$/, () => ({ zh: '只有队长可以操作', ja: 'チームのリーダーのみ操作できます' })],
  [/^Not in a team$/, () => ({ zh: '你还没有加入团队', ja: 'チームに参加していません' })],
  [/^Team not found$/, () => ({ zh: '找不到这个团队', ja: 'チームが見つかりません' })],
  [/^Team course not found$/, () => ({ zh: '找不到这个队伍课题', ja: 'チームコースが見つかりません' })],
  [/^courseName is required$/, () => ({ zh: '请填写课题名', ja: 'コース名を入力してください' })],
  [/^courseName too long$/, () => ({ zh: '课题名太长', ja: 'コース名が長すぎます' })],
  [/^Chart not found$/, () => ({ zh: '找不到这个谱面，可能还没有收录', ja: 'この譜面が見つかりません（未収録の可能性があります）' })],
  [/^Join request already pending$/, () => ({ zh: '已有待处理的加入申请', ja: '参加申請は処理待ちです' })],
  [/^Unsupported by this game$/, () => ({ zh: '这个游戏不支持该功能', ja: 'このゲームでは利用できません' })],
  [/^Ranking is computing/, () => ({ zh: '排行榜正在计算，请稍后刷新', ja: 'ランキングを集計中です。しばらくしてから再読み込みしてください' })],
  [/^Service unavailable$/, () => ({ zh: '服务暂不可用', ja: 'サービスが一時的に利用できません' })],
  [/^Failed to fetch$|^NetworkError|^Load failed$/, () => ({ zh: '无法连接服务器，请检查网络', ja: 'サーバーに接続できません' })],
]

export function translateServerError(message: string, locale: ErrorLocale = activeLocale): string {
  if (locale === 'en') return message
  for (const [re, fn] of ENTRIES) {
    const m = message.match(re)
    if (m) return fn(m)[locale]
  }
  return message
}
