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

  const registry = app.registry.for('9hz-xyz-9hz-xyz');

  registry
    .registerTab(
      {
        id: 'general',
        label: '通用',
        icon: 'fas fa-sliders-h',
      },
      20
    )
    .registerTab(
      {
        id: 'ads',
        label: '广告',
        icon: 'fas fa-rectangle-ad',
      },
      10
    )
    .registerSection(
      {
        id: 'general-settings',
        label: '通用设置',
        tab: 'general',
        icon: 'fas fa-sliders-h',
      },
      20
    )
    .registerSection(
      {
        id: 'ad-settings',
        label: '广告设置',
        tab: 'ads',
        icon: 'fas fa-rectangle-ad',
      },
      10
    );

  const rightRailAdsSettingKey = 'flarum-9hz-xyz.right_rail_ads';
  let rightRailAdsRowSequence = 0;
  const rightRailAdsComponent = regDefault('common/Component');

  function readRightRailAds(value) {
    let parsed;

    try {
      parsed = JSON.parse(value || '[]');
    } catch (error) {
      return [];
    }

    if (!Array.isArray(parsed)) return [];

    return parsed.map((ad) => ({
      name: ad && typeof ad.name === 'string' ? ad.name : '',
      image: ad && typeof ad.image === 'string' ? ad.image : '',
      url: ad && typeof ad.url === 'string' ? ad.url : '',
    }));
  }

  function createRightRailAdsRow(row = {}) {
    rightRailAdsRowSequence += 1;

    return {
      rowKey: `flarum9hzXyz-rightRailAd-row-${rightRailAdsRowSequence}`,
      name: row.name || '',
      image: row.image || '',
      url: row.url || '',
    };
  }

  class Flarum9HzXyzRightRailAdsEditor extends rightRailAdsComponent {
    oninit(vnode) {
      this.flarum9hzXyzStream = vnode.attrs.stream;
      this.flarum9hzXyzComposingField = null;
      this.flarum9hzXyzDraggedRowKey = null;
      this.flarum9hzXyzDropTarget = null;
      this.flarum9hzXyzSyncFromStream();
    }

    onbeforeupdate(vnode) {
      this.flarum9hzXyzStream = vnode.attrs.stream;

      const streamValue = String(this.flarum9hzXyzStream() || '[]');
      if (streamValue !== this.flarum9hzXyzLastStreamValue) {
        this.flarum9hzXyzSyncFromStream();
      }
    }

    flarum9hzXyzRowsPayload() {
      return this.flarum9hzXyzRows.map((row) => ({
        name: row.name,
        image: row.image,
        url: row.url,
      }));
    }

    flarum9hzXyzSyncFromStream() {
      const parsed = readRightRailAds(this.flarum9hzXyzStream());
      const previousRows = this.flarum9hzXyzRows || [];

      this.flarum9hzXyzRows = parsed.map((row, index) => {
        if (previousRows[index]) {
          return Object.assign(previousRows[index], row);
        }

        return createRightRailAdsRow(row);
      });
      this.flarum9hzXyzLastStreamValue = String(this.flarum9hzXyzStream() || '[]');
    }

    flarum9hzXyzStore(redraw = false) {
      const serialized = JSON.stringify(this.flarum9hzXyzRowsPayload());
      this.flarum9hzXyzLastStreamValue = serialized;
      this.flarum9hzXyzStream(serialized);

      if (redraw) m.redraw();
    }

    flarum9hzXyzUpdateField(index, field, value, redraw = true) {
      const row = this.flarum9hzXyzRows[index];
      if (!row || row[field] === value) return;

      row[field] = value;
      this.flarum9hzXyzStore(false);

      if (redraw) m.redraw();
    }

    addRow() {
      const row = createRightRailAdsRow();
      this.flarum9hzXyzRows.push(row);
      this.flarum9hzXyzStore(false);
      m.redraw();

      // Wait for Mithril to finish creating the row before moving focus.
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const input = document.getElementById(
            `${row.rowKey}-name`
          );
          if (input) input.focus();
        });
      });
    }

    removeRow(index) {
      this.flarum9hzXyzRows.splice(index, 1);
      this.flarum9hzXyzStore(false);
      m.redraw();
    }

    flarum9hzXyzDropPlacement(event) {
      const element = event.currentTarget;
      if (!element || typeof element.getBoundingClientRect !== 'function') return null;

      const rect = element.getBoundingClientRect();
      return event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    }

    flarum9hzXyzStartRowDrag(rowKey, event) {
      this.flarum9hzXyzDraggedRowKey = rowKey;
      this.flarum9hzXyzDropTarget = null;

      if (!event.dataTransfer) return;

      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', rowKey);
      const item = event.currentTarget.closest('.Flarum9HzXyz-rightRailAdsEditor-item');
      if (item) event.dataTransfer.setDragImage(item, 24, 24);
    }

    flarum9hzXyzDragOverRow(rowKey, event) {
      if (!this.flarum9hzXyzDraggedRowKey) return;

      event.preventDefault();
      event.redraw = false;
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

      if (rowKey === this.flarum9hzXyzDraggedRowKey) {
        if (this.flarum9hzXyzDropTarget) {
          this.flarum9hzXyzDropTarget = null;
          m.redraw();
        }
        return;
      }

      const placement = this.flarum9hzXyzDropPlacement(event);
      const current = this.flarum9hzXyzDropTarget;

      if (!placement) return;
      if (!current || current.rowKey !== rowKey || current.placement !== placement) {
        this.flarum9hzXyzDropTarget = { rowKey, placement };
        m.redraw();
      }
    }

    flarum9hzXyzDropRow(rowKey, event) {
      event.preventDefault();
      event.redraw = false;

      const draggedKey = this.flarum9hzXyzDraggedRowKey;
      const current = this.flarum9hzXyzDropTarget;
      const placement = current && current.rowKey === rowKey
        ? current.placement
        : this.flarum9hzXyzDropPlacement(event);

      this.flarum9hzXyzDraggedRowKey = null;
      this.flarum9hzXyzDropTarget = null;

      if (!draggedKey || draggedKey === rowKey || !placement) {
        m.redraw();
        return;
      }

      const fromIndex = this.flarum9hzXyzRows.findIndex((row) => row.rowKey === draggedKey);
      if (fromIndex === -1) {
        m.redraw();
        return;
      }

      const [movedRow] = this.flarum9hzXyzRows.splice(fromIndex, 1);
      const targetIndex = this.flarum9hzXyzRows.findIndex((row) => row.rowKey === rowKey);
      if (targetIndex === -1) {
        this.flarum9hzXyzRows.splice(fromIndex, 0, movedRow);
        m.redraw();
        return;
      }

      const insertIndex = targetIndex + (placement === 'after' ? 1 : 0);
      this.flarum9hzXyzRows.splice(insertIndex, 0, movedRow);
      this.flarum9hzXyzStore(false);
      m.redraw();
    }

    flarum9hzXyzEndRowDrag(event) {
      if (event) event.redraw = false;
      this.flarum9hzXyzDraggedRowKey = null;
      this.flarum9hzXyzDropTarget = null;
      m.redraw();
    }

    renderField(row, index, field, label, placeholder) {
      const id = `${row.rowKey}-${field}`;
      const composing = () => this.flarum9hzXyzComposingField === id;

      return m('div.Flarum9HzXyz-rightRailAdsEditor-field', [
        m('label', { for: id }, label),
        m('input.FormControl', {
          id,
          type: 'text',
          value: row[field],
          placeholder,
          autocomplete: 'off',
          spellcheck: 'false',
          inputmode: field === 'name' ? 'text' : 'url',
          oncompositionstart: () => {
            this.flarum9hzXyzComposingField = id;
          },
          oncompositionend: (event) => {
            this.flarum9hzXyzComposingField = null;
            this.flarum9hzXyzUpdateField(index, field, event.target.value, true);
          },
          oninput: (event) => {
            this.flarum9hzXyzUpdateField(
              index,
              field,
              event.target.value,
              !composing()
            );
          },
        }),
      ]);
    }

    view() {
      const rows = this.flarum9hzXyzRows;
      const list = rows.length
        ? m(
          'div.Flarum9HzXyz-rightRailAdsEditor-list',
          rows.map((row, index) => {
            const dropTarget = this.flarum9hzXyzDropTarget;
            const dropClass = dropTarget && dropTarget.rowKey === row.rowKey
              ? dropTarget.placement === 'before'
                ? ' isDropBefore'
                : ' isDropAfter'
              : '';
            const itemClass = 'Flarum9HzXyz-rightRailAdsEditor-item'
              + (this.flarum9hzXyzDraggedRowKey === row.rowKey ? ' isDragging' : '')
              + dropClass;

            return m('section', {
              key: row.rowKey,
              className: itemClass,
              ondragover: (event) => this.flarum9hzXyzDragOverRow(row.rowKey, event),
              ondrop: (event) => this.flarum9hzXyzDropRow(row.rowKey, event),
            }, [
              m('div.Flarum9HzXyz-rightRailAdsEditor-itemHeader', [
                m('div.Flarum9HzXyz-rightRailAdsEditor-itemHeaderLeading', [
                  m('span.Flarum9HzXyz-rightRailAdsEditor-dragHandle', {
                    draggable: 'true',
                    title: '拖动调整广告顺序',
                    'aria-label': `拖动调整广告 ${index + 1} 的顺序`,
                    ondragstart: (event) => this.flarum9hzXyzStartRowDrag(row.rowKey, event),
                    ondragend: (event) => this.flarum9hzXyzEndRowDrag(event),
                  }, m('i.fas.fa-grip-vertical')),
                  m('h4.Flarum9HzXyz-rightRailAdsEditor-itemTitle', `广告 ${index + 1}`),
                ]),
                m(
                  'button.Button.Button--icon.Button--link.Flarum9HzXyz-rightRailAdsEditor-remove',
                  {
                    type: 'button',
                    title: '删除此广告',
                    'aria-label': `删除广告 ${index + 1}`,
                    onclick: () => this.removeRow(index),
                  },
                  m('i.fas.fa-trash-alt')
                ),
              ]),
              this.renderField(row, index, 'name', '商家名称', '例如：示例商家'),
              this.renderField(
                row,
                index,
                'image',
                '图片链接网址',
                'https://example.com/banner.png 或 /assets/banner.png'
              ),
              this.renderField(
                row,
                index,
                'url',
                '点击图片的跳转链接',
                'https://example.com/ 或 /d/123'
              ),
            ]);
          })
        )
        : m('div.Flarum9HzXyz-rightRailAdsEditor-empty', '暂无图片广告。点击“添加广告”创建第一条。');

      return m('div.Flarum9HzXyz-rightRailAdsEditor', [
        m('div.Flarum9HzXyz-rightRailAdsEditor-header', [
          m('div.Flarum9HzXyz-rightRailAdsEditor-heading', [
            m('div.Flarum9HzXyz-rightRailAdsEditor-title', '右栏图片广告'),
          ]),
          m(
            'button.Button.Button--primary.Flarum9HzXyz-rightRailAdsEditor-add',
            { type: 'button', onclick: () => this.addRow() },
            [m('i.fas.fa-plus'), ' 添加广告']
          ),
        ]),
        list,
      ]);
    }
  }

  function rightRailAdsSetting() {
    const stream = this.setting(rightRailAdsSettingKey, '[]', '右栏图片广告');
    return m(Flarum9HzXyzRightRailAdsEditor, { stream });
  }

  rightRailAdsSetting.section = 'ad-settings';
  rightRailAdsSetting.label = '右栏图片广告';

  const formattingWarningSetting = () => m(
    Alert,
    {
      type: 'warning',
      icon: 'fas fa-exclamation-triangle',
      title: '请勿同时启用 9hz.xyz 和 FoF Formatting',
      dismissible: false,
    },
    '本扩展已集成 FoF Formatting 的格式化功能。两者同时启用可能导致帖子排版或视频嵌入冲突。完成设置迁移后，请在扩展列表中停用 FoF Formatting。'
  );
  formattingWarningSetting.section = 'general-settings';
  formattingWarningSetting.label = '格式化冲突提示';
  formattingWarningSetting.help = '请勿同时启用 9hz.xyz 和 FoF Formatting。';

  registry.registerSetting(formattingWarningSetting, 100, 'flarum-9hz-xyz.formattingWarning');

  registry.registerSetting({
    setting: 'flarum-9hz-xyz.id_slug_enabled',
    type: 'switch',
    section: 'general-settings',
    label: '使用数字 ID 作为讨论链接',
    help: '开启后使用讨论 ID 作为 URL slug，例如 /d/123；关闭后恢复 Flarum 默认的标题 slug。默认开启，关闭后新生成的链接将使用默认规则。',
  });

  registry.registerSetting({
    setting: 'flarum-9hz-xyz.poll_interval',
    type: 'number',
    section: 'general-settings',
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
    registry.registerSetting({
      setting: 'flarum-9hz-xyz.formatting.' + key,
      type: 'switch',
      section: 'general-settings',
      label,
    });
  }

  registry.registerSetting(rightRailAdsSetting, 50, 'flarum9hzXyzRightRailAdsEditor');
});

module.exports = {};
