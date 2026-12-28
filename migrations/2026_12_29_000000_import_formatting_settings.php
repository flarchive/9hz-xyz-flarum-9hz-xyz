<?php

use Illuminate\Database\Schema\Builder;

return [
    'up' => function (Builder $schema): void {
        $settings = $schema->getConnection()->table('settings');
        $legacy = (clone $settings)->where('key', 'like', 'fof-formatting.plugin.%')->pluck('value', 'key');
        foreach (['autoimage', 'fancypants', 'htmlentities', 'mediaembed', 'tasklists'] as $plugin) {
            $key = 'fof-formatting.plugin.' . $plugin;
            if ($legacy->has($key)) {
                (clone $settings)->insertOrIgnore([
                    'key' => 'flarum-9hz-xyz.formatting.' . $plugin,
                    'value' => (int) (bool) $legacy->get($key),
                ]);
            }
        }
        // 9hz already enabled PipeTables independently of FoF's switch.
    },
    'down' => function (Builder $schema): void {
        $schema->getConnection()->table('settings')->where('key', 'like', 'flarum-9hz-xyz.formatting.%')->delete();
    },
];
