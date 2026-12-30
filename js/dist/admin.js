app.initializers.add('9hz-xyz-9hz-xyz', () => {
  const reg = (path) => flarum.reg.get('core', path);
  const regDefault = (path) => {
    const module = reg(path);
    return module && module.default !== undefined ? module.default : module;
  };
  const extendModule = reg('common/extend');
  const extend = extendModule.extend || (extendModule.default && extendModule.default.extend);
  const ExtensionPage = regDefault('admin/components/ExtensionPage');
  const Alert = regDefault('common/components/Alert');
  const LinkButton = regDefault('common/components/LinkButton');

  extend(ExtensionPage.prototype, 'infoItems', function (items) {
    if (this.attrs.id !== '9hz-xyz-9hz-xyz') return;

    items.add(
      'flarum9hzXyzSite',
      m(
        LinkButton,
        {
          href: 'https://9hz.xyz',
          icon: 'fas fa-globe',
          className: 'Button Button--text',
          external: true,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        '9号站'
      ),
      11
    );
  });

  app.registry.for('9hz-xyz-9hz-xyz').registerSetting(
    () => m(
      Alert,
      {
        type: 'warning',
        icon: 'fas fa-exclamation-triangle',
        title: '请勿同时启用 9hz.xyz 和 FoF Formatting',
        dismissible: false,
      },
      '本扩展已集成 FoF Formatting 的格式化功能。两者同时启用可能导致帖子排版或视频嵌入冲突。完成设置迁移后，请在扩展列表中停用 FoF Formatting。'
    ),
    100,
    'flarum-9hz-xyz.formattingWarning'
  );

  app.registry.for('9hz-xyz-9hz-xyz').registerSetting({
    setting: 'flarum-9hz-xyz.id_slug_enabled',
    type: 'switch',
    label: '使用数字 ID 作为讨论链接',
    help: '开启后使用讨论 ID 作为 URL slug，例如 /d/123；关闭后恢复 Flarum 默认的标题 slug。默认开启，关闭后新生成的链接将使用默认规则。',
  });

  app.registry.for('9hz-xyz-9hz-xyz').registerSetting({
    setting: 'flarum-9hz-xyz.poll_interval',
    type: 'number',
    label: '新消息检查间隔（秒）',
    help: '设置首页未读讨论提醒和系统通知数量的检查间隔，允许范围为 5 到 3600 秒。',
    min: 5,
    max: 3600,
    step: 5,
  });

  const formatting = {
    autoimage: '将图片直链显示为图片',
    fancypants: '自动排版引号、破折号等标点',
    htmlentities: '解析 HTML 字符实体',
    mediaembed: '显示 YouTube 和 B 站原生播放器（不自动播放）',
    pipetables: '支持 Markdown 表格',
    tasklists: '支持 Markdown 任务列表',
  };

  for (const [key, label] of Object.entries(formatting)) {
    app.registry.for('9hz-xyz-9hz-xyz').registerSetting({
      setting: 'flarum-9hz-xyz.formatting.' + key,
      type: 'switch',
      label,
    });
  }
});

module.exports = {};

