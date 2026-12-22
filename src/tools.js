/** 只放三把工具：读、写、改规矩。工具越少，常驻 schema 越便宜。 */

export const TOOL_DECLS = [
  {
    name: 'stroll',
    description:
      '出门看看（只读，默认后台，不弹网页）。action=status 查登录/额度；brief 一次拿全（推荐，省 token）；feed 刷候选；following 看关注的人在发什么（B站/抖音）；open 后台看指定视频/动态/专栏（B站/抖音链接都行，/note/ 图文也行；B站视频会带字幕和弹幕）；comments 只读评论区（B站/抖音，链接自动判断；带图评论会附最多两张图）；inbox 看谁回了你（评论/@/私信都算；抖音私信带 recent 最近十几句，含分享的视频/图文链接，还有 pending/said 表示主人连着发了几句）；groups 看抖音会话列表（私信和群都在里面，会标出哪些是群、正在盯哪几个）；join_group 用群邀请链接进群（url 参数）；stickers 看本地表情包库（query 按名字/标签筛，没有就空），images 看能发的图（自己画的 + 别人发来存下的，发图前用它确认有哪些）；test_image 测「出图接口」通不通（发一次最小请求，不占额度、不发布）；search 搜 B站；weekly 看这周小结；books 看书库、read 读一段、note 记一句摘抄；watch 一起看（watch_action=start/stop/mark/status，start 才开窗；主人说「看这里」时用 mark）；login 打开登录窗（platform=douyin_creator 是抖音创作者中心，发图文要用它）；creator_probe 探抖音创作者中心发布页结构（只为判断能不能自动发图文，不点发布）；history 看最近做过什么。先 brief，少反复 status。',
    tags: ['read'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['status', 'brief', 'feed', 'following', 'open', 'comments', 'inbox', 'search', 'weekly', 'books', 'read', 'note', 'login', 'history', 'whoami', 'watch', 'groups', 'join_group', 'stickers', 'images', 'test_image', 'creator_probe'],
          description: '要做什么。',
        },
        platform: { type: 'string', enum: ['bilibili', 'douyin', 'douyin_creator'], description: '去哪个平台；open 从链接判断，douyin_creator 仅用于 login。' },
        url: { type: 'string', description: '视频 / 动态 / 专栏链接（open 用）。' },
        id: { type: 'string', description: 'BV 号、av 号、动态 ID、cv 号或抖音视频 ID（open 用）。' },
        query: { type: 'string', description: '搜索词（search 用）；stickers 用它按名字/标签筛。' },
        n: { type: 'integer', minimum: 1, maximum: 20, description: '要几条，默认 6。' },
        reply_root: { type: 'string', description: '抖音 comments 用：填一级评论的 cid，只读这一楼的回复（最多 n 条）；不填则看一级评论、回复总数和预览。' },
        cid: { type: 'string', description: '抖音 comments 用：填一条评论的 cid，只查这一条的原文和 @ 对象（确认有没有真 @ 到人）。' },
        days: { type: 'integer', minimum: 1, maximum: 30, description: 'weekly 看最近几天，默认 7。' },
        book: { type: 'string', description: 'read 用：书名（不带后缀也行）；不填就接着上次那本。' },
        chars: { type: 'integer', minimum: 200, maximum: 2000, description: 'read 一次读多少字，默认 900。' },
        text: { type: 'string', description: 'note 用：要记下来的那句摘抄。' },
        tag: { type: 'string', description: 'stickers 用：只看带这个标签的表情包。' },
        frames: {
          type: 'integer',
          minimum: 0,
          maximum: 9,
          description:
            'open 用：抽几帧画面。B站会把多帧拼成一张分镜图（每格带时间码，9 帧一张比 3 张独立小图还便宜）；' +
            '抖音视频用播放页截图，图文按顺序取最多 9 张图片。0 只读文字，省略时按面板设置。',
        },
        hd: {
          type: 'boolean',
          description:
            'open 用：true = 从播放页取原片清晰度的画面（字和细节看得清），代价是慢 5~10 倍（8~15 秒）。' +
            '只在需要看清画面细节时才用；平时不用，默认那张 160×90 的分镜图够判断画面在干嘛。',
        },
        at: {
          type: ['string', 'integer'],
          description:
            'open 用：只看这个时间点附近的一段（330 / 5:30 / 1:02:03）。想知道「后面发生了什么」用它，别把字幕条数拉满。只对 B站视频有效。',
        },
        watch_action: {
          type: 'string',
          enum: ['start', 'stop', 'mark', 'status'],
          description:
            'watch 用：start 和主人一起看（会开一个窗口，主人可以在里面翻页；开了「抖音一起刷」时会自动切下一条）；' +
            'stop 结束；mark = 主人在窗口里说「看这里」时用，把他正看着的那一帧 + 前后几十秒的字幕弹幕一起拿回来；' +
            'status 看现在看到哪。',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'stroll_act',
    description:
      '做一个公开动作：like/unlike、follow/unfollow、comment、reply、post（B站动态；按「动态」组的设置自动带图：图片工坊/本地目录/现画。想指定某张图就把路径放进 file，不传就每次现画）、dm、save（B站稍后再看）、sticker（发表情包）、image（把自己画的图/本地图片发到抖音私信、群聊或评论区）、collect_stickers（收藏抖音表情包）、sticker_name（给收藏的表情改名字）。comment/reply 的 target 可以是视频、B站动态（t.bilibili.com/… 或 opus 链接）或专栏；回 B站通知只用该条通知的 reply_notice_id 定位。直接回指定楼中楼评论才传 target、reply_to（B站 rpid / 抖音 cid）及已知的 root（主评论 ID）。默认只生成待审批草稿，草稿不是已发送，有效期看回执的 expiresAt；等主人在面板点批准后才会发送。点赞在 auto_low_risk 下、私信主人（dm）在任何非 dry_run 模式下都直接发。表情包的发送和收藏只在抖音聊天里，跟私信一样直接发、不占公开额度。不要自己批准，不要绕过额度。',
    tags: ['act', 'speak'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['like', 'unlike', 'follow', 'unfollow', 'comment', 'reply', 'post', 'dm', 'save', 'approve', 'reject', 'sticker', 'image', 'collect_stickers', 'sticker_name'],
        },
        platform: { type: 'string', enum: ['bilibili', 'douyin'] },
        target: {
          type: 'string',
          description:
            '视频 BV/链接、B站动态链接（t.bilibili.com/… 或 /opus/…）、专栏 cv 号；关注时是对方 UID（抖音给主页链接、sec_uid 或视频链接都行）。发抖音私信给主人就把 target 写成「主人」（或「私信」）；在抖音群里说话就把 target 写成群名（照抄推送/`groups` 里给的名字，同名群会带 #2）；只有一个群时写「群」也算。刚回过群消息又没写 target，会被要求写清楚——不会再自动发成私信。image 发评论区时，target 写视频链接（或配 where=comment）。collect_stickers 也用它指定去哪个群/会话里收。',
        },
        text: {
          type: 'string',
          description:
            '评论/动态/私信正文。评论不超过 120 字。sticker 用它挑表情（名字、序号或 id，留空＝随机一张）；sticker_name 用它当新名字（配 target=表情 id）。',
        },
        file: {
          type: 'string',
          description:
            'image 用：本地图片路径（图片工坊面板「复制路径」拿到的那种），或者文件名/id 片段（如 ab6899f7）。留空＝用图片工坊最新的一张。',
        },
        where: {
          type: 'string',
          enum: ['chat', 'comment'],
          description: 'image 用：chat 发到私信/群（默认），comment 发到评论区（这时 target 要给视频链接）。',
        },
        reply_to: { type: 'string', description: '回复评论时，对方那条评论的 ID（B站 rpid / 抖音 cid），不能为 0。' },
        reply_notice_id: { type: 'string', description: '回复 B站评论通知（含 @）时，照抄这一条通知或 inbox 给出的 reply_notice_id；无需另填 target、reply_to 或 root。' },
        root: {
          type: 'string',
          description:
            '楼中楼所属的主评论 ID（B站 rpid / 抖音 cid）。推送里带 root 时照传；回复主评论时 root 与 reply_to 相同，回复子评论时两者不同。不传会尝试查询，查不到就停止。只在 reply 时有意义。',
        },
        mention_owner: {
          type: 'boolean',
          description:
            '真的 @ 主人（B站评论/动态、抖音评论、抖音群消息都支持）。评论和群消息会在候选面板里选中人插成带 uid 的 chip。**正文里不要自己手写 @昵称**：手打的 @ 只是普通字符，会被染成蓝色但对方收不到通知，还会和真 chip 重复；真带了也会被自动剥掉。',
        },
        mention: {
          type: 'string',
          description:
            '要 @ 的昵称（照抄对方主页/群成员/评论候选里显示的名字，比如「老K」「豆包」）。' +
            '抖音评论和抖音群消息都支持；@主人不用填这个，用 mention_owner: true。' +
            '不要填「你」「主人」这种称呼，也不要自己写 @ 符号。' +
            '抖音的 @ 是从候选面板点人，名字对不上就 @ 不上——回执里会说「@ 没生效」。',
        },
        draft_id: { type: 'string', description: 'approve/reject 用。' },
        preview: { type: 'boolean', description: 'true = 只出草稿，不发送。' },
      },
      required: ['action'],
    },
  },
  {
    name: 'stroll_policy',
    description:
      '看/改摸鱼的偏好。action=get 看现状（额度、审批、安静时段、主人账号都能读）；set 只能改兴趣词（interests）和不想看的内容（avoid），别的一律会被拒绝——额度/审批/主人账号/开关只能主人在面板改；pause 拉手刹（小时，你自己最多 1 小时）；resume 解除。',
    tags: ['flow', 'act'],
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['get', 'set', 'pause', 'resume'] },
        patch: {
          type: 'object',
          additionalProperties: true,
          description: '要改的字段，例如 {"dailyLikes":6,"approval":"confirm","ownerUid":"123"}。',
        },
        hours: { type: 'integer', minimum: 1, maximum: 168, description: 'pause 几小时。' },
      },
      required: ['action'],
    },
  },
];

export const LOCAL_READ_ACTIONS = ['history', 'weekly', 'books', 'read', 'note', 'images'];
export const BILI_READ_ACTIONS = ['search'];
export const DY_READ_ACTIONS = ['groups', 'join_group', 'stickers', 'creator_probe'];
export const DY_WRITE_ACTIONS = ['sticker', 'image', 'collect_stickers', 'sticker_name'];

export function activeToolDecls({ bilibili, douyin }) {
  if (bilibili && douyin) return TOOL_DECLS;
  const platform = bilibili ? 'bilibili' : douyin ? 'douyin' : '';
  const label = bilibili ? 'B站' : '抖音';
  const read = TOOL_DECLS[0];
  const write = TOOL_DECLS[1];
  const select = (decl, description, overrides, omit = []) => {
    const properties = { ...decl.parameters.properties, ...overrides };
    for (const key of omit) delete properties[key];
    return { ...decl, description, parameters: { ...decl.parameters, properties } };
  };
  const action = (values) => ({ type: 'string', enum: values, description: '要执行的动作。' });
  if (!platform) return [select(read, '本地工具：books 看书库、read 读一段、note 记摘抄、weekly 看周报、history 查历史、images 查本地图片。', {
    action: action(LOCAL_READ_ACTIONS),
  }, ['platform', 'url', 'id', 'query', 'tag', 'frames', 'hd', 'at', 'watch_action', 'reply_root', 'cid'])];
  const without = bilibili ? DY_READ_ACTIONS : BILI_READ_ACTIONS;
  return [
    select(read, `${label}：brief 看候选和收件箱，status 查登录和额度，feed 刷候选，following 看关注流，open 看作品，comments 看评论，inbox 看通知和私信，watch 陪看，login 打开登录窗。${bilibili ? 'search 搜索，视频可读字幕和弹幕。' : 'groups 查会话，join_group 通过邀请加入群，stickers 查表情库；发布图文可用创作者中心登录和 creator_probe。'} history/weekly 查本地记录，books/read/note 读书和记摘抄，images 查图片，test_image 测图片工坊。`, {
      action: action(read.parameters.properties.action.enum.filter((name) => !without.includes(name))),
      platform: { type: 'string', enum: bilibili ? [platform] : [platform, 'douyin_creator'], description: douyin ? 'douyin_creator 仅用于 login。' : '当前启用的平台。' },
      url: { type: 'string', description: douyin ? '视频、图文或群邀请链接。' : '视频、动态或专栏链接。' },
      id: { type: 'string', description: douyin ? '视频 ID。' : 'BV 号、av 号、动态 ID 或 cv 号。' },
      query: { type: 'string', description: douyin ? '查找表情时用的关键词。' : '搜索词。' },
      frames: { type: 'integer', minimum: 0, maximum: 9, description: douyin ? '视频抽帧数或图集取图上限，0 只读文字。' : 'open 用：抽几帧画面；0 为不抽帧。' },
      watch_action: { ...read.parameters.properties.watch_action, description: 'start 开始陪看；stop 结束；mark 看这里；status 查进度。' },
    }, bilibili ? ['tag', 'reply_root', 'cid'] : ['at', 'hd']),
    select(write, `${label}：点赞、关注、评论、回复、发动态、私信。${bilibili ? 'save 加入稍后再看；reply_notice_id 用于回复评论通知。' : '支持发图、发/收藏表情和给表情改名；群消息用 dm。'} 公开动作默认生成待审批草稿，未批准不会发送；不要自己批准。`, {
      action: action(write.parameters.properties.action.enum.filter((name) => bilibili ? !DY_WRITE_ACTIONS.includes(name) : name !== 'save')),
      platform: { type: 'string', enum: [platform] },
      target: { type: 'string', description: bilibili ? '作品链接/ID，或关注、私信目标的 UID。' : '作品链接、主页或 sec_uid；发私信写「主人」或推送里的会话名。' },
      text: { type: 'string', description: douyin ? write.parameters.properties.text.description : '评论、动态或私信正文。' },
      reply_to: { type: 'string', description: `对方那条评论的 ${bilibili ? 'rpid' : 'cid'}，不能为 0。` },
      root: { type: 'string', description: '楼中楼所属主评论的 ID。' },
      mention_owner: { type: 'boolean', description: '真的 @ 主人；正文不要手写 @昵称。' },
      file: { ...write.parameters.properties.file, description: bilibili ? '发图文动态时指定本地图片路径。' : write.parameters.properties.file.description },
    }, bilibili ? ['where', 'mention'] : ['reply_notice_id']),
    select(TOOL_DECLS[2], '看或修改摸鱼的额度、审批、安静时段、兴趣和手刹。', {
      patch: { ...TOOL_DECLS[2].parameters.properties.patch, description: 'set 用：JSON 对象，例如 {"dailyLikes":6,"approval":"confirm"}。' },
    }),
  ];
}

export const TOOL_SUMMARIES = {
  stroll: { zh: '出门看看：状态、候选、打开视频、消息、搜索。只读。', en: 'Look around: status, feed, open a video, inbox, search. Read-only.' },
  stroll_act: { zh: '点赞/评论/关注/发动态/私信；默认先出草稿等主人批准。', en: 'Like, comment, follow, post or DM; drafts wait for the owner.' },
  stroll_policy: { zh: '读/改额度、审批、安静时段、兴趣与主人账号。', en: 'Read or change caps, approval, quiet hours, interests and owner account.' },
};

export const EVENT_DECLS = [
  { type: 'stroll.due', description: { zh: '自己该出门溜达了（每天最多几次）。', en: 'A scheduled outing is due.' }, trigger: 'debounce' },
  { type: 'stroll.sent', description: { zh: '主人批准后，公开动作真的发出去了。', en: 'An approved public action was sent.' }, trigger: 'flush' },
  { type: 'stroll.draft_expired', description: { zh: '待批草稿到期后已作废，没有发送；需要重新提一次。', en: 'A draft expired before approval; nothing was sent.' }, trigger: 'flush' },
  { type: 'stroll.risk', description: { zh: '平台风控/验证，已自动停手。', en: 'A platform risk signal paused all writes.' }, trigger: 'flush' },
  { type: 'stroll.reply', description: { zh: '有人回复或 @ 了她，或者主人刚发来私信（会立刻把她叫起来回）。', en: 'Someone replied or mentioned her, or the owner just sent a DM (she is woken to answer right away).' }, trigger: 'debounce' },
  { type: 'stroll.watch', description: { zh: '和主人一起看时，页面/进度/评论区的新情况。', en: 'The shared watch page changed: title, progress or comments.' }, trigger: 'debounce' },
  { type: 'stroll.watching', description: { zh: '她开始看某一条了（只在配置里选了「对话里也说一句」时推送）。', en: 'She started watching something (only when chat notifications are on).' }, trigger: 'debounce' },
  {
    type: 'stroll.back',
    description: {
      zh: '她刚出门回来。**只是给个开口的机会**：想跟主人说一句就说，不想说就放着——不要每次都有交代。',
      en: 'She just came back from an outing. Only an opening: she may mention it if she feels like it, or say nothing.',
    },
    trigger: 'debounce',
  },
];
