<?php

use Flarum\Api\Context as ApiContext;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\DiscussionResource;
use Flarum\Api\Schema;
use Flarum\Approval\Event\PostWasApproved;
use Flarum\Discussion\Discussion;
use Flarum\Discussion\Event\Saving as DiscussionSaving;
use Flarum\Discussion\Event\Started as DiscussionStarted;
use Flarum\Extend;
use Flarum\Frontend\Document;
use Flarum\Post\Event\Posted;
use Illuminate\Support\Arr;
use Flarum9HzXyz\Api\Controller\UnreadDiscussionCountController;
use Flarum9HzXyz\Listener\NotifyDiscussionAuthorOnReply;
use Flarum9HzXyz\Notification\DiscussionAuthorReplyBlueprint;
use Flarum9HzXyz\Slug\IdSlugDriver;
use Flarum9HzXyz\Title\DiscussionTitleGenerator;
use s9e\TextFormatter\Configurator;

require_once __DIR__ . '/src/Api/Controller/UnreadDiscussionCountController.php';
require_once __DIR__ . '/src/Listener/NotifyDiscussionAuthorOnReply.php';
require_once __DIR__ . '/src/Notification/DiscussionAuthorReplyBlueprint.php';
require_once __DIR__ . '/src/Slug/IdSlugDriver.php';
require_once __DIR__ . '/src/Title/DiscussionTitleGenerator.php';

$fallbackTitleDiscussions = [];

/**
 * Add video providers that are common in mainland China.
 *
 * FoF Formatting delegates MediaEmbed support to s9e TextFormatter. The
 * extension keeps the custom providers available even when FoF Formatting is
 * not installed, without enabling every optional MediaPack provider.
 */
function flarum9hzXyzConfigureDomesticMediaProviders(Configurator $configurator): void
{
    if (!isset($configurator->MediaEmbed)) {
        $configurator->plugins->load('MediaEmbed', [
            'createMediaBBCode' => isset($configurator->BBCodes),
        ]);
    }

    $mediaEmbed = $configurator->MediaEmbed;

    if (!isset($configurator->tags['YOUKU'])) {
        $mediaEmbed->add('youku', [
            'attributes' => [],
            'example' => 'https://v.youku.com/v_show/id_XMzY0NTMyMTgxMg==.html',
            'extract' => [
                '!youku\\.com/v(?:_show|ideo)/id_(?\'id\'[-A-Za-z0-9=_]+)!i',
            ],
            'homepage' => 'https://www.youku.com/',
            'host' => ['youku.com'],
            'iframe' => [
                'src' => 'https://player.youku.com/embed/{@id}',
                'style' => [
                    'border' => '0',
                    'height' => '360px',
                    'max-width' => '100%',
                    'width' => '100%',
                ],
            ],
            'name' => 'Youku',
            'scrape' => [],
            'tags' => ['videos'],
        ]);
    }

    if (!isset($configurator->tags['BILIBILI'])) {
        $mediaEmbed->add('bilibili', [
            'attributes' => [
                'id' => [
                    'filterChain' => ['#identifier'],
                    'required' => true,
                ],
                'page' => [
                    'filterChain' => ['#uint'],
                    'required' => false,
                ],
            ],
            'example' => 'https://www.bilibili.com/video/BV1xx411c7mD',
            'extract' => [
                '!bilibili\\.com/video/(?\'id\'BV[-\\w]+)!i',
                '![?&]p=(?\'page\'\\d+)!i',
            ],
            'homepage' => 'https://www.bilibili.com/',
            'host' => ['bilibili.com'],
            'iframe' => [
                'src' => 'https://player.bilibili.com/player.html?bvid={@id}<xsl:if test="@page">&amp;page=<xsl:value-of select="@page"/></xsl:if>&amp;autoplay=0',
                'style' => [
                    'border' => '0',
                    'height' => '360px',
                    'max-width' => '100%',
                    'width' => '100%',
                ],
            ],
            'name' => 'Bilibili',
            'scrape' => [],
            'tags' => ['videos'],
        ]);
    }

    if (!isset($configurator->tags['TENCENTVIDEO'])) {
        $mediaEmbed->add('tencentvideo', [
            'attributes' => [
                'id' => [
                    'filterChain' => ['#identifier'],
                    'required' => true,
                ],
            ],
            'example' => 'https://v.qq.com/x/page/abc123.html',
            'extract' => [
                '!v\\.qq\\.com/x/page/(?\'id\'[-\\w]+)\\.html!i',
                '!v\\.qq\\.com/x/cover/[^/]+/(?\'id\'[-\\w]+)\\.html!i',
                '!v\\.qq\\.com/(?:txp/)?iframe/player\\.html\\?vid=(?\'id\'[-\\w]+)!i',
            ],
            'homepage' => 'https://v.qq.com/',
            'host' => ['v.qq.com'],
            'iframe' => [
                'src' => 'https://v.qq.com/txp/iframe/player.html?vid={@id}&amp;tiny=0&amp;auto=0',
                'style' => [
                    'border' => '0',
                    'height' => '360px',
                    'max-width' => '100%',
                    'width' => '100%',
                ],
            ],
            'name' => 'Tencent Video',
            'scrape' => [],
            'tags' => ['videos'],
        ]);
    }
}

return [
    (new Extend\Event())
        ->listen(DiscussionSaving::class, function (DiscussionSaving $event) use (&$fallbackTitleDiscussions) {
            $discussion = $event->discussion;

            if ($discussion->exists || trim((string) $discussion->title) !== '') {
                return;
            }

            $content = Arr::get($event->data, 'attributes.content');
            $title = DiscussionTitleGenerator::generate(is_string($content) ? $content : null);

            if ($title) {
                $discussion->title = $title;

                return;
            }

            $fallbackTitleDiscussions[spl_object_id($discussion)] = true;
            $discussion->title = '未命名讨论';
        })
        ->listen(DiscussionStarted::class, function (DiscussionStarted $event) use (&$fallbackTitleDiscussions) {
            $discussion = $event->discussion;
            $discussionId = spl_object_id($discussion);

            if (!isset($fallbackTitleDiscussions[$discussionId])) {
                return;
            }

            unset($fallbackTitleDiscussions[$discussionId]);

            if ($discussion->id) {
                $discussion->title = '未命名讨论 #' . $discussion->id;
                $discussion->save();
            }
        })
        ->listen(Posted::class, [NotifyDiscussionAuthorOnReply::class, 'handlePosted'])
        ->listen(PostWasApproved::class, [NotifyDiscussionAuthorOnReply::class, 'handleApproved']),

    (new Extend\ApiResource(DiscussionResource::class))
        ->field('title', function ($field) {
            if ($field instanceof \Flarum\Api\Schema\Attribute) {
                $field->rules(['nullable', 'string'], true, true);
                $field->nullable(true);
                $field->maxLength(80);
                $field->rule(function (ApiContext $context) {
                    return function ($attribute, $value, $fail) use ($context) {
                        if (!is_string($value)) {
                            return;
                        }

                        $trimmed = trim($value);

                        if ($trimmed === '') {
                            if ($context->updating()) {
                                $fail('title must not be empty');
                            }

                            return;
                        }

                        if (mb_strlen($trimmed, 'UTF-8') < 3) {
                            $fail('title must be at least 3 characters');
                        }
                    };
                });
                $field->set(function (Discussion $discussion, ?string $value, ApiContext $context) {
                    $value = is_string($value) ? $value : '';

                    if ($context->updating()) {
                        if (trim($value) !== '') {
                            $discussion->rename($value);
                        }
                    } else {
                        $discussion->title = $value;
                    }
                });
            }

            return $field;
        })
        ->fields(function () {
            return [
                Schema\Boolean::make('flarum9hzXyzUserProvidedTitle')
                    ->get(function (Discussion $discussion): bool {
                        $title = trim((string) $discussion->title);

                        if ($title === '' || preg_match('/^未命名讨论(?: #\d+)?$/u', $title)) {
                            return false;
                        }

                        $firstPost = $discussion->firstPost;
                        $content = $firstPost ? $firstPost->content : null;
                        $generatedTitle = is_string($content)
                            ? DiscussionTitleGenerator::generate($content)
                            : null;

                        return $generatedTitle === null || trim($generatedTitle) !== $title;
                    }),
            ];
        })
        ->endpoint(Endpoint\Index::class, function (Endpoint\Index $endpoint): Endpoint\Index {
            return $endpoint->addDefaultInclude(['firstPost', 'firstPost.likes']);
        }),

    (new Extend\Notification())
        ->type(DiscussionAuthorReplyBlueprint::class, ['alert']),

    (new Extend\Formatter())
        ->configure(function (Configurator $configurator) {
            // Integrated from askvortsov/flarum-markdown-tables.
            $configurator->PipeTables;

            flarum9hzXyzConfigureDomesticMediaProviders($configurator);

            if (!isset($configurator->tags['YOUTUBE'])) {
                return;
            }

            $youtube = $configurator->tags['YOUTUBE'];
            $youtube->template = str_replace(
                'www.youtube-nocookie.com',
                'www.youtube.com',
                $youtube->template
            );
        }),

    (new Extend\ModelUrl(Discussion::class))
        ->addSlugDriver('default', IdSlugDriver::class)
        ->addSlugDriver('utf8', IdSlugDriver::class),

    (new Extend\Settings())
        ->default('flarum-9hz-xyz.id_slug_enabled', true)
        ->default('flarum-9hz-xyz.poll_interval', 30)
        ->serializeToForum('flarum9hzXyzPollInterval', 'flarum-9hz-xyz.poll_interval', function ($value) {
            return max(5, min(3600, (int) $value));
        }),

    (new Extend\Routes('api'))
        ->get('/flarum-9hz-xyz/unread-count', 'flarum-9hz-xyz.unread-count', UnreadDiscussionCountController::class),

    (new Extend\Frontend('forum'))
        ->js(__DIR__ . '/js/dist/forum.js')
        ->css(__DIR__ . '/js/less/forum.less')
        ->content(function (Document $document) {
            $fontStylesheet = resolve('filesystem')
                ->disk('flarum-assets')
                ->url('extensions/flarum-lang-chinese-simplified/google-fonts/noto-sans-sc.css');

            $document->preHead['flarum-9hz-xyz-fonts'] =
                '<link rel="stylesheet" href="' . e($fontStylesheet) . '">';
        }),

    (new Extend\Frontend('admin'))
        ->js(__DIR__ . '/js/dist/admin.js'),
];
