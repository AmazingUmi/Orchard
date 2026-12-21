// macOS 状态栏图标（显示的一侧）。用系统自带的 osascript 运行：
//   osascript -l JavaScript statusitem.jxa.js <图标目录>
// 只管显示，不含业务逻辑：标准输入每行收一份菜单内容（JSON），
// 点击菜单项时往标准输出写一行（open、quit 或 start <时段 id>）。
// 标准输入一关（果园退出了），图标跟着消失。
ObjC.import('Cocoa');

function run(argv) {
  const iconDir = argv[0];
  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyAccessory); // 不在程序坞里出现
  const stdin = $.NSFileHandle.fileHandleWithStandardInput;
  const stdout = $.NSFileHandle.fileHandleWithStandardOutput;
  const emit = line => stdout.writeData($(line + '\n').dataUsingEncoding($.NSUTF8StringEncoding));

  // 单色模板图，系统按深浅色自动上色。
  const image = (name, size) => {
    const img = $.NSImage.alloc.initWithContentsOfFile(`${iconDir}/${name}.svg`);
    if (img.isNil()) return null;
    img.setSize($.NSMakeSize(size, size));
    img.setTemplate(true);
    return img;
  };

  let target, item, buf = '';
  const menu = $.NSMenu.alloc.init;
  menu.setAutoenablesItems(false);

  const add = (title, action, { icon, on, value } = {}) => {
    const mi = $.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(title, action, '');
    if (action) mi.setTarget(target); else mi.setEnabled(false);
    if (icon) { const img = image(icon, 16); if (img) mi.setImage(img); }
    if (on) mi.setState($.NSControlStateValueOn);
    if (value) mi.setRepresentedObject($(value));
    menu.addItem(mi);
  };

  const render = m => {
    const img = image(m.icon, 18);
    if (img) { item.button.image = img; item.button.title = ''; }
    else item.button.title = '🍊'; // 系统读不了 SVG 时的退路
    item.button.toolTip = m.header;
    menu.removeAllItems;
    add(m.header, null);
    menu.addItem($.NSMenuItem.separatorItem);
    for (const b of m.items) add(b.title, 'pick:', { icon: b.icon, on: b.current, value: b.id });
    if (!m.items.length) add(m.empty, null);
    menu.addItem($.NSMenuItem.separatorItem);
    add(m.open, 'open:');
    add(m.quit, 'quit:');
  };

  ObjC.registerSubclass({
    name: 'OrchardStatus',
    methods: {
      'read:': {
        types: ['void', ['id']],
        implementation: note => {
          const data = note.userInfo.objectForKey($.NSFileHandleNotificationDataItem);
          if (!Number(data.length)) { app.terminate(null); return; }
          // 对面只发 ASCII（中文写成 \uXXXX），分段读到也不会把一个字切坏。
          buf += ObjC.unwrap($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding));
          const lines = buf.split('\n');
          buf = lines.pop();
          if (lines.length) {
            try { render(JSON.parse(lines[lines.length - 1])); }
            catch (e) { console.log('orchard menubar: ' + e); }
          }
          stdin.readInBackgroundAndNotify;
        }
      },
      'pick:': { types: ['void', ['id']], implementation: sender => emit('start ' + ObjC.unwrap(sender.representedObject)) },
      'open:': { types: ['void', ['id']], implementation: () => emit('open') },
      'quit:': { types: ['void', ['id']], implementation: () => emit('quit') } // 果园收到后停服务，并结束本脚本
    }
  });

  target = $.OrchardStatus.alloc.init;
  item = $.NSStatusBar.systemStatusBar.statusItemWithLength($.NSVariableStatusItemLength);
  item.button.title = '🍊';
  item.setMenu(menu);
  $.NSNotificationCenter.defaultCenter.addObserverSelectorNameObject(target, 'read:', $.NSFileHandleReadCompletionNotification, stdin);
  stdin.readInBackgroundAndNotify;
  app.run;
}
