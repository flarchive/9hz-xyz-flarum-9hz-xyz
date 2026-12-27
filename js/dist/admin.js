app.initializers.add('9hz-xyz-9hz-xyz', () => {
  const reg = (path) => flarum.reg.get('core', path);
  const regDefault = (path) => {
    const module = reg(path);
    return module && module.default !== undefined ? module.default : module;
  };
  const extendModule = reg('common/extend');
  const extend = extendModule.extend || (extendModule.default && extendModule.default.extend);
  const ExtensionPage = regDefault('admin/components/ExtensionPage');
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
});

module.exports = {};

