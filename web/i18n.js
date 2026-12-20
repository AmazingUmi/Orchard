/* 果园的界面语言。中文是源语言，英文按中文原文查表；查不到就显示中文。
   语言存在浏览器里（guoyuan.lang），没选过就跟浏览器语言走。 */
const LANG = (() => {
  try { const v = localStorage.getItem('guoyuan.lang'); if (v === 'zh' || v === 'en') return v; } catch (e) {}
  return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
})();
function setLang(l) { try { localStorage.setItem('guoyuan.lang', l); } catch (e) {} }

const EN = {
'重试':'Retry','连不上果园服务，请重试':'Can’t reach Orchard. Please try again.','正在同步…':'Syncing…',
'查看冲突草稿':'View conflicting drafts','有改动需要核对':'Check conflicting edits','本地草稿':'Local drafts',
'另一端修改或删除了相同内容。冲突处保留了服务端版本。下面是本页的本地草稿，请复制需要保留的内容。':'Another device changed or removed the same data. The server version was kept for conflicts. Copy any edits you want to keep from your local drafts below.',
'还有改动未确认，暂不切换语言':'Some changes are still pending. Language kept unchanged.',
'已保留这条记录，需要删除请点“砍掉”':'Entry kept. Use Cut to remove it.',
'上级任务已删除，无法撤销':'The parent was removed. Unable to undo.',
'定位到树上':'Show in tree','新增子任务':'Add a subtask','继续拆分':'Split further','继续自己做':'Resume myself',
'收到结果，待检验':'Result received · review next','上次派发的指令':'Last instructions sent',
'确认导入':'Confirm import','将新增 {0} 个任务、{1} 颗袋里的种子，跳过 {2} 个重复项。':'Add {0} tasks and {1} bag items. Skip {2} duplicates. ',
'设置将被替换。':'Settings will be replaced. ','当前计时将结算，并采用备份中的时段。':'The current timer will be logged and the backed-up block restored.',
// 林间 · 树
'林间':'Grove','一棵树':'Tree','朝夕':'Day','四时':'Seasons','果园':'Orchard','果':'Orchard',
'交给 agent':'Hand to an agent','自己做':'Do it yourself','先想清楚':'Think it through first','继续拆':'Split further',
'目标清楚':'Clear goal','背景充分':'Enough context','容易检验':'Easy to check','可以撤回':'Reversible','需要亲手练':'A skill to practise',
'补上目的和完成标准；反复出现的问题，记进你的指令模板。':'Add the purpose and the done criteria. If it keeps happening, put it in your instruction template.',
'把缺的信息补进这棵树的土壤，之后整棵树的任务派发时都会带上。':'Add the missing information to this tree’s soil. Every task sent from this tree will carry it from now on.',
'拆得更细再派，或者改成“人”，自己做。':'Split it smaller before sending, or switch it to “Me” and do it yourself.',
'回到上级任务重新想；不再需要的子任务改为“搁置”。':'Go back to the parent task and rethink it. Mark subtasks you no longer need as “Shelved”.',
'背景':'Background','这个课题的来龙去脉、已经知道的事':'How this project came about and what is already known',
'试过的路':'Tried before','试过什么、为什么没用，免得 agent 再提':'What was tried and why it failed, so the agent won’t suggest it again',
'术语与约定':'Terms & conventions','领域术语、变量命名、格式要求':'Domain terms, variable names, formatting rules',
'数据与文件':'Data & files','数据在哪、什么格式、代码仓库':'Where the data lives, its format, code repositories',
'未命名':'Untitled',
'果园任务 ID：':'Orchard task ID: ',
'若已连接果园 MCP，先核对任务 ID。完成后把结果和检验依据追加到这项任务的记录，状态改为“待检验”，由我验收。':'If connected to Orchard via MCP, first verify the task ID. When finished, append the results and verification evidence to the task log and set the status to “To review” (待检验) for my review.',
'任务：':'Task: ','所属：':'Part of: ','为什么做：':'Why: ','完成标准：':'Done when: ','我会这样检验：':'How I will check it: ','输入 / 背景：':'Input / background: ','项目背景：':'Project background:','{0}：':'{0}:',
'开始前，请先用几句话复述你对任务的理解和打算怎么做；有不清楚的地方先问我，不要猜。':'Before you start, restate in a few sentences how you understand the task and how you plan to do it. If anything is unclear, ask me instead of guessing.',
'涉及覆盖、提交、发送这类不可撤回的操作时，停在最后一步，等我确认。':'For anything irreversible, such as overwriting, submitting or sending, stop before the last step and wait for my confirmation.',
'{0} 的树':'Tree: {0}','种子':'Seed','待验收':'To review','返工':'Redo','agent 结的果':'Fruit from agents','亲手结的果':'Fruit by hand','长成了':'Grown',
'还是一颗种子，等你把问题想清楚':'Still a seed, waiting for you to think the question through',
'{0} 朵花等你验收':'{0} to review','{0} 片黄叶':'{0} to redo','结了 {0} 颗果':'{0} fruit','{0} 片叶子在长':'{0} growing',
'刚发芽，往下拆出第一根枝吧':'Just sprouted. Split out the first branch.',
'保存中…':'Saving…','已保存':'Saved','和服务断开了，正在重连':'Lost the connection to the server, reconnecting',
'没连上果园服务，改动先留在页面里，稍后重试':'Couldn’t reach the Orchard server. Your changes are kept on the page and will be retried.',
'目的':'purpose','完成标准':'Done criteria','{0} 条土壤':'{0} soil notes','带着{0}':'With {0}','、':', ',
'成了一颗新种子':'Became a new seed','放进了「{0}」':'Added to “{0}”',
'这个浏览器里还留着之前存在本机浏览器的果园：{0}。要把它们搬进果园服务吗？浏览器里的旧数据会原样留着，不会删。':'This browser still holds an orchard saved by an earlier version: {0}. Move it into the Orchard server? The old copy in the browser is left as it is.',
'{0} 个任务':'{0} tasks','{0} 颗种子袋里的种子':'{0} seeds in the bag','搬过来了 {0}':'Moved over {0}','{0} 颗种子':'{0} seeds',
'连不上果园服务，确认它还在运行后刷新页面':'Can’t reach the Orchard server. Make sure it is running, then reload the page.',
'正在载入…':'Loading…','正在载入':'Loading','空空的果园':'An empty orchard',
'每个研究主题是一颗种子。把问题想清楚了就播种，往下拆出的任务会长成枝叶。':'Each research topic is a seed. Plant it once the question is clear, and the tasks you split out grow into branches and leaves.',
'播下第一颗种子':'Plant the first seed','看看示例':'See an example','你的果园':'Your orchard','＋ 播下新种子':'+ Plant a new seed','果仓 · {0} 棵长成的树':'Barn · {0} grown trees',
'嫩芽 待处理':'Bud · to do','绿叶 进行中':'Leaf · in progress','花苞 待验收':'Blossom · to review','橘子 agent 结的':'Orange · by an agent','苹果 亲手结的':'Apple · by hand','黄叶 返工':'Yellow leaf · redo','卷芽 还在想':'Curled bud · still thinking',
'这棵树的项目背景，派发时会带进指令':'Background for this tree, included in every instruction you send','土壤':'Soil',
'这棵树在果仓里。给它加新任务，或者有任务返工，它会自动回到林间。':'This tree is in the barn. Add a task, or send one back for redo, and it returns to the grove.',
'新任务':'new task','缩进':'indent','提出':'outdent','调整顺序':'reorder','砍掉':'Cut','＋ 长出第一根枝':'+ Grow the first branch',
'结完了':'Done','下面的果都收了，去确认一下':'Everything below is harvested. Take a look.','果都收了':'All harvested',
'展开':'Expand','折叠':'Collapse','还没归类':'Not sorted yet','长出子任务':'Add a subtask','砍掉（Ctrl/⌘ + Backspace）':'Cut (Ctrl/⌘ + Backspace)',
'先播种：把问题想清楚，勾上“目标清楚”再点“播种”':'Plant it first: think the question through, tick “Clear goal”, then press “Plant”.',
'「{0}」从果仓回到林间，继续长':'“{0}” is back in the grove from the barn','已经长在主干上了':'Already on the trunk','撤销':'Undo',
'这棵树砍掉了':'Tree cut down','砍掉了 {0} 个任务':'Cut {0} tasks','砍掉了 1 个任务':'Cut 1 task',
'开始时间不能晚于现在':'The start can’t be later than now','不能早于这段深耕开始的 {0}':'Can’t be earlier than {0}, when this deep-work block began',
'结束时间要晚于开始时间':'The end must be after the start','最晚只能到深耕结束的 {0}':'At the latest {0}, when deep work ends',
'删掉这条':'Delete this note','{0} 条':'{0}','再加一条{0}':'Add another {0} note','再加一条':'Add another',
'目的（为什么做）':'Purpose (why)','做这件事是为了…':'This is for…','做到什么程度算完成':'What counts as finished','检验方式':'How to check','你打算怎么检查结果':'How you will check the result','输入 / 背景':'Input / background','需要的数据、文件、背景信息':'Data, files and background needed',
'返回':'Back','一颗种子':'A seed','一棵树的主干':'The trunk of a tree','这个课题想回答什么问题？':'What question does this project want to answer?','写下任务…':'Write a task…','名称':'Name',
'想清楚了吗':'Is it clear?','播种':'Plant','还没想好，收回种子袋':'Not yet, put it back in the seed bag',
'在果仓里':'In the barn','想再长新枝，就把它拿回林间。':'To grow new branches, bring it back to the grove.','拿回林间':'Back to the grove','长成了，收进果仓':'Grown, store it in the barn',
'这根枝结完了':'This branch is done','这根枝的果都收了':'This branch is fully harvested','它的完成标准是“{0}”。':'Its done criteria: “{0}”. ',
'要是还得往下做，就再长新枝，它会自动重新打开。':'If there is more to do, grow a new branch and it reopens on its own.',
'达到了就点“结完了”；还没有，就继续往下长新枝。':'If that is met, press “Done”. If not, keep growing new branches.','还要再长':'Keep growing',
'能派给 agent 吗':'Can an agent do it?','归类':'Sort','给 agent 的指令':'Instructions for the agent','复制指令，派出去':'Copy instructions and send','状态':'Status',
'检验记录':'Review notes','验收时发现了什么':'What you found when reviewing','没做好的原因':'Why it went wrong','去补土壤':'Add to the soil',
'砍掉这棵树':'Cut down this tree','（含下级）':' (with subtasks)','补土壤':'Add soil','归为“{0}”':'Sort as “{0}”',
'种下了':'Planted','「{0}」结完了':'“{0}” is done','先写一句这颗种子是什么，再收回去':'Write a line about what this seed is before putting it back',
'收回种子袋了，写过的内容也一起带着，修枝时再决定种不种':'Back in the seed bag with everything you wrote. Decide whether to plant it when you prune.',
'「{0}」收进果仓了':'“{0}” is stored in the barn','「{0}」回到林间了':'“{0}” is back in the grove',
'主干的完成标准是“{0}”。':'The trunk’s done criteria: “{0}”. ','达到了，就算长成了，可以收进果仓；还没有，就继续往下长新枝。':'If that is met, the tree is grown and can go to the barn. If not, keep growing new branches.',
'「{0}」的果都收了':'“{0}” is fully harvested','一共结了 {0}。':'It bore {0} in all.','{0} 颗橘子':'{0} oranges','{0} 颗苹果':'{0} apples','还要继续长':'Keep growing',
'「{0}」下面的果都收了，对照它的完成标准看看结完了没有':'Everything under “{0}” is harvested. Check it against its done criteria.','去看看':'Look',
'浏览器没让复制，请手动选中文字复制':'The browser blocked copying. Select the text and copy it by hand.',
// 朝夕
'巡园':'Patrol','采花 · 照料黄叶 · 浇水':'Pick blossoms · tend yellow leaves · water','挑错和判断，节奏快':'Spotting problems and judging, at a quick pace',
'深耕':'Deep work','亲手栽培':'Growing by hand','长时间专注，一次只照料一件事':'Long focus, one thing at a time',
'漫想':'Wander','在园子里走走':'A walk in the garden','发散，不赶时间':'Open-ended, no hurry',
'修枝':'Prune','修剪 · 嫁接 · 安排明天':'Trim · graft · plan tomorrow','结构化地规划':'Structured planning','时段':'Block',
'半小时':'30 min','1 小时':'1 h','2 小时':'2 h','半天':'Half a day','{0} 小时':'{0} h','{0} 分钟':'{0} min','{0} 小时 {1} 分':'{0} h {1} min',
'「{0}」记了 {1}，':'Logged {1} on “{0}”. ','开始计时：{0}':'Timing: {0}','{0}（默认）':'{0} (default)','不计时':'No timer','开始{0}':'Start {0}',
'都清空了':'All clear','只看':'Show','全部':'All','复制指令':'Copy instructions','采花':'Pick blossoms','通过':'Passed','照料黄叶':'Tend yellow leaves',
'复制改过的指令，状态改回进行中':'Copy the revised instructions and set the status back to in progress','复制指令，重新派发':'Copy instructions and resend',
'浇水':'Water','在路上':'Out with agents',' 项':'',' · 已做 {0}':' · {0} so far','正在做 · 这次 {0}':'In progress · {0} this time',' · 之前 {0}':' · {0} before',
'停下':'Stop','完成':'Done','计时':'Timer','开始时间':'Start time','自动停下的时间':'Automatic stop time','最晚到 {0} 深耕结束，到点自动停':'Stops on its own at {0}, when deep work ends','到点自动停':'Stops on its own',
'今天':'Today','已排':'Planned',' 小时':' h','挪到明天':'Move to tomorrow','开始给这件计时':'Start timing this','做这件':'Work on this',' · 之前的':' · from before',
'还可以放进今天':'More you could do today','挑一两件放进今天':'Pick one or two for today','放进今天':'Do today',
'还卷着的芽':'Curled buds','想清楚了，这个芽就结成果':'Once it is clear, this bud becomes fruit','想清楚了':'Figured out',
'种子袋':'Seed bag','放到哪棵树':'Which tree','放到…':'Move to…','作为新种子':'As a new seed','丢掉':'Discard',
'修剪与归类':'Trim and sort','明天的深耕':'Tomorrow’s deep work','移出':'Remove','还可以放进明天':'More you could do tomorrow','放进明天':'Do tomorrow',
'到点了，「{0}」自动停下，记了 {1}':'Time’s up. “{0}” stopped on its own with {1} logged','时间到了，收个尾吧':'Time’s up. Time to wrap up.','还剩 {0} 分钟':'{0} min left','{0} 开始 · ':'Started {0} · ',
'先退出':'Leave for now','收工':'Finish for the day','结束这个时段':'End this block','今天收的果':'Fruit harvested today','接下来':'Up next',
'往前挪':'Move earlier','往后挪':'Move later','去掉这一段':'Remove this block','再看看':'Open again','开始':'Start',
'今天还没有安排时段，从下面加一段吧。':'Nothing planned for today yet. Add a block below.','加一段':'Add a block','记了 {0}':'Logged {0}','去掉了「{0}」':'Removed “{0}”',
'做完了':'Done','默认 {0}':'Default {0}','时间到了':'Time’s up','专注中':'Focusing','还剩 · {0} 结束':'Ends at {0}','收个尾，点“结束这个时段”':'Wrap up, then press “End this block”',
'正在做：':'Working on: ','都做完了':'All done','可以休息了':'Time to rest','还没有安排':'Nothing planned','今天的果':'Today’s fruit','今天深耕':'Deep work today',
'花都看过了。':'All the blossoms are checked.','站起来走走，喝口水。':'Stand up, walk around, drink some water.','脑子可以放空一会儿。':'Let your mind rest for a while.',
'今天收了 {0} 颗果。明天排了 {1} 件，安心下班。':'{0} fruit harvested today, {1} tasks planned for tomorrow. Enjoy your evening.',
'收工啦':'That’s a wrap','{0}结束了':'{0} is over','好':'OK','仍要派发':'Send anyway','在路上的已经有 {0} 项，明天可能验不过来':'{0} tasks are already out with agents. You may not be able to review them all tomorrow.',
'指令已复制，状态改为进行中':'Instructions copied, status set to in progress','指令已复制':'Instructions copied','改过的指令已复制，状态改回进行中':'Revised instructions copied, status set back to in progress',
'想清楚了，结了一颗果':'Figured out. One more fruit.','「{0}」记了 {1}':'Logged {1} on “{0}”','停下了，不到 1 分钟没有记':'Stopped. Under a minute, so nothing was logged.',
'收了一颗 agent 结的果':'Harvested a fruit from an agent','收了一颗亲手结的果':'Harvested a fruit grown by hand',
'多久':'How long','已做 {0}':'{0} so far','哪天做':'When','明天':'Tomorrow','先不排':'Not yet',
'{0}默认分钟':'{0} default minutes','分钟':'min','{0}的时长填 5 到 480 分钟':'{0} must be between 5 and 480 minutes','设置已保存':'Settings saved','填 5 到 480 之间的分钟数':'Enter a number of minutes between 5 and 480',
// 四时
'本周':'This week','本月':'This month','果园总览':'Orchard overview','收获的果':'Fruit harvested','agent 结的':'By agents','亲手结的':'By hand',
'新长的枝':'New branches','派出去':'Sent out','分':'m','深耕计时':'Deep work timed','各棵树':'By tree','还没有树':'No trees yet','收获':'Harvest','这段时间还没有收获':'Nothing harvested in this period',
// 种子袋
'从种子袋里挑一颗来播':'Pick a seed from the bag to plant','种一颗全新的':'Plant a new one','袋里有 {0} 颗':'{0} in the bag',
'拿出来当一颗新种子，接着想清楚':'Take it out as a new seed and keep thinking it through','拿出来播':'Take out and plant',
'袋子是空的。想到什么，在上面写下来就收进来了。':'The bag is empty. Write anything that comes to mind above and it goes in.',
'丢掉了':'Discarded','收进种子袋了，修枝时再整理':'In the seed bag. Sort it when you prune.',
// 备份
'备份已复制':'Backup copied','备份文件已下载':'Backup file downloaded','读不了这个文件':'Can’t read this file','这段文字不是有效的备份':'This text isn’t a valid backup',
'{0} 颗袋里的种子':'{0} seeds in the bag','导入了 {0}':'Imported {0}','没有新内容要导入':'Nothing new to import','，{0} 个已经有了，跳过':'; skipped {0} that already exist','；设置已恢复':'; settings restored',
// 数据值（存的是中文，显示时翻译）
'待处理':'To do','进行中':'In progress','待检验':'To review','搁置':'Shelved',
'派':'Agent','人':'Me','想':'Think','拆':'Split',
'指令不清':'Unclear instructions','背景缺失':'Missing context','能力不足':'Beyond its ability','目标本身变了':'The goal changed',
'还是一颗种子':'Still a seed','把研究问题想清楚，就可以播种':'Think the research question through, then plant it',
'已经长出枝叶':'Already has branches','看下面的子任务':'See the subtasks below','刚发芽':'Just sprouted','往下拆出第一个任务':'Split out the first task',
'目标还说不清，先别派':'The goal isn’t clear yet, don’t send it','这是你要练的能力':'This is a skill you want to practise',
'拆到每一步都好检验；拆不动就自己做':'Split until every step is easy to check. If it won’t split, do it yourself.',
'可以派，先补背景':'Can send, add context first','把整棵树都要用的背景写进土壤':'Write the background the whole tree needs into the soil',
'可以派，最后一步你来':'Can send, you do the last step','不可撤回的动作留给自己':'Keep irreversible actions for yourself',
'可以直接派给 agent':'Ready to send to an agent','目标清楚、好检验、能撤回':'Clear goal, easy to check, reversible',
// 页面上固定的文字（index.html）
'种子袋（Alt+S）':'Seed bag (Alt+S)','想到什么，先丢进来…':'Drop in whatever comes to mind…','丢进种子袋':'Drop into the seed bag','更多':'More',
'设置':'Settings','备份与导入':'Backup & import','任务详情':'Task details',
'果园的数据存在本机的果园服务里，服务每天也会自动留一份快照。想自己另存一份，就点“下载文件”。下面是整座果园的数据，包括树、任务、种子袋和设置；要恢复时，点“从文件导入”选备份文件，或把备份粘贴进来再点“导入”。导入只补上缺的部分，已经有的不会重复，也不会删掉现有的树；设置会换成备份里的。':'Your orchard is stored by the Orchard server on this computer, which also keeps a daily snapshot. To keep your own copy, press “Download”. Below is all of your orchard’s data: trees, tasks, the seed bag and settings. To restore, press “Import from file” and choose a backup, or paste a backup here and press “Import”. Importing only adds what is missing: nothing is duplicated and no existing tree is removed. Settings are replaced with the ones in the backup.',
'备份数据':'Backup data','关闭':'Close','从文件导入':'Import from file','导入':'Import','复制':'Copy','下载文件':'Download',
'搬来旧的果园？':'Bring over your old orchard?','不用了':'No thanks','搬过来':'Move it over',
'语言':'Language','朝夕里每一类时段的默认时长。点“开始”时还可以再改。':'Default length of each kind of block in Day. You can still change it when you press “Start”.',
'每天大概能认真验收几项（派发会参考这个上限）':'How many tasks you can review carefully per day (used as a limit when sending)',
'取消':'Cancel','保存':'Save','这一段做多久？倒计时从你点“开始”的那一刻算起。':'How long is this block? The countdown starts when you press “Start”.',
'或者自己填（分钟）':'Or enter minutes','比如 45':'e.g. 45'
};

function tt(s, ...a) {
  let r = LANG === 'en' && Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s;
  return a.length ? r.replace(/\{(\d)\}/g, (_, i) => a[i]) : r;
}

/* 日期 */
const WD_ZH = '日一二三四五六';
const fmtDay = d => LANG === 'en' ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : `${d.getMonth() + 1}月${d.getDate()}日 · 周${WD_ZH[d.getDay()]}`;
const fmtMonth = d => LANG === 'en' ? d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : `${d.getFullYear()}年${d.getMonth() + 1}月`;
const wdShort = d => LANG === 'en' ? d.toLocaleDateString('en-US', { weekday: 'narrow' }) : WD_ZH[d.getDay()];
const monShort = d => LANG === 'en' ? d.toLocaleDateString('en-US', { month: 'short' }) : (d.getMonth() + 1) + '月';

/* 把页面上写死的文字和提示换成当前语言 */
(function () {
  document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-CN';
  if (LANG !== 'en') return;
  document.title = EN['果园'];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const k = n.nodeValue.trim();
    if (k && EN[k] != null) n.nodeValue = n.nodeValue.replace(k, EN[k]);
  }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]'))
    for (const a of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v && EN[v] != null) el.setAttribute(a, EN[v]); }
  document.body.classList.add('lang-en');
})();
