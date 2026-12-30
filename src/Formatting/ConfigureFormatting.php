<?php

namespace Flarum9HzXyz\Formatting;

use Flarum\Settings\SettingsRepositoryInterface;
use s9e\TextFormatter\Configurator;

final class ConfigureFormatting
{
    public const PREFIX = 'flarum-9hz-xyz.formatting.';
    public const PLUGINS = [
        'Autoimage', 'FancyPants', 'HTMLEntities', 'MediaEmbed', 'PipeTables', 'TaskLists',
    ];

    public function __construct(private SettingsRepositoryInterface $settings)
    {
    }

    public function __invoke(Configurator $configurator): void
    {
        foreach (self::PLUGINS as $plugin) {
            if (!$this->settings->get(self::PREFIX . strtolower($plugin))) {
                continue;
            }

            if ($plugin === 'MediaEmbed') {
                $this->configureYouTube($configurator);
            } else {
                $configurator->$plugin;
            }
        }

        // Legacy BILIBILI tags may contain a URL tag. Render its text only to avoid nested links.
        $bilibili = $configurator->tags['BILIBILI'] ?? $configurator->tags->add('BILIBILI');
        $bilibili->template = <<<'XSL'
            <a target="_blank" rel="ugc noopener nofollow">
                <xsl:attribute name="href">https://www.bilibili.com/video/<xsl:value-of select="@id"/><xsl:if test="@page">?p=<xsl:value-of select="@page"/></xsl:if></xsl:attribute>
                <xsl:value-of select="."/>
            </a>
            XSL;
    }

    private function configureYouTube(Configurator $configurator): void
    {
        if (!isset($configurator->MediaEmbed)) {
            $configurator->plugins->load('MediaEmbed', [
                'createMediaBBCode' => isset($configurator->BBCodes),
            ]);
        }

        // Keep s9e's playlist, clip and timestamp handling. Autoplay defaults to off.
        $youtube = $configurator->MediaEmbed->add('youtube');
        $dom = $youtube->template->asDOM();
        foreach ($dom->getElementsByTagName('iframe') as $frame) {
            $frame->removeAttribute('loading');
            $frame->setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            $frame->setAttribute('allow', "autoplay 'none'; encrypted-media; picture-in-picture");
            $frame->setAttribute('title', 'YouTube');
        }
        $dom->saveChanges();
    }
}
