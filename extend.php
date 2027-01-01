<?php

use Flarum\Api\Context as ApiContext;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\DiscussionResource;
use Flarum\Api\Schema;
use Flarum\Approval\Event\PostWasApproved;
use Flarum\Discussion\Discussion;
use Flarum\Discussion\Event\Saving as DiscussionSaving;
use Flarum\Extend;
use Flarum\Frontend\Document;
use Flarum\Post\Event\Posted;
use Flarum\Settings\Event\Saved as SettingsSaved;
use Flarum9HzXyz\Api\Controller\UnreadDiscussionCountController;
use Flarum9HzXyz\Formatting\ConfigureFormatting;
use Flarum9HzXyz\Listener\NotifyDiscussionAuthorOnReply;
use Flarum9HzXyz\Notification\DiscussionAuthorReplyBlueprint;
use Flarum9HzXyz\Slug\IdSlugDriver;
use Flarum9HzXyz\Title\DiscussionTitleGenerator;
use Illuminate\Support\Arr;

require_once __DIR__ . '/src/Api/Controller/UnreadDiscussionCountController.php';
require_once __DIR__ . '/src/Formatting/ConfigureFormatting.php';
require_once __DIR__ . '/src/Listener/NotifyDiscussionAuthorOnReply.php';
require_once __DIR__ . '/src/Notification/DiscussionAuthorReplyBlueprint.php';
require_once __DIR__ . '/src/Slug/IdSlugDriver.php';
require_once __DIR__ . '/src/Title/DiscussionTitleGenerator.php';

$formattingSettings = new Extend\Settings();
foreach (ConfigureFormatting::PLUGINS as $plugin) {
    $key = ConfigureFormatting::PREFIX . strtolower($plugin);
    $formattingSettings
        ->default($key, in_array($plugin, ['PipeTables', 'MediaEmbed'], true))
        ->resetJsCacheFor($key);
}

$fallbackTitleDiscussions = [];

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
        ->listen('eloquent.created: ' . Discussion::class, function (Discussion $discussion) use (&$fallbackTitleDiscussions) {
            $discussionId = spl_object_id($discussion);

            if (!isset($fallbackTitleDiscussions[$discussionId])) {
                return;
            }

            unset($fallbackTitleDiscussions[$discussionId]);

            if ($discussion->id) {
                $discussion->title = '未命名讨论 #' . $discussion->id;
                $discussion->saveQuietly();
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

    $formattingSettings,

    (new Extend\Formatter())->configure(ConfigureFormatting::class),

    (new Extend\Event())
        ->listen(SettingsSaved::class, function (SettingsSaved $event) {
            foreach (array_keys($event->settings) as $key) {
                if (str_starts_with($key, ConfigureFormatting::PREFIX)) {
                    resolve('flarum.formatter')->flush();
                    break;
                }
            }
        }),

    (new Extend\ModelUrl(Discussion::class))
        ->addSlugDriver('default', IdSlugDriver::class)
        ->addSlugDriver('utf8', IdSlugDriver::class),

    (new Extend\Settings())
        ->serializeToForum('flarum9hzXyzVideoEmbeds', ConfigureFormatting::PREFIX . 'mediaembed', 'boolval')
        ->default('flarum-9hz-xyz.id_slug_enabled', true)
        ->default('flarum-9hz-xyz.poll_interval', 30)
        ->serializeToForum('flarum9hzXyzPollInterval', 'flarum-9hz-xyz.poll_interval', function ($value) {
            return max(5, min(3600, (int) $value));
        })
        ->default('flarum-9hz-xyz.right_rail_ads', '[]')
        ->serializeToForum('flarum9hzXyzRightRailAds', 'flarum-9hz-xyz.right_rail_ads', function ($value) {
            $normalizeUrl = static function ($candidate): ?string {
                if (!is_string($candidate)) {
                    return null;
                }

                $url = trim($candidate);

                if ($url === '' || preg_match('/[\x00-\x1F\x7F\\\\]/', $url)) {
                    return null;
                }

                // Allow site-root relative links while rejecting protocol-relative URLs.
                if ($url[0] === '/') {
                    return str_starts_with($url, '//') ? null : $url;
                }

                if (!preg_match('#^https?://#i', $url)) {
                    return null;
                }

                $parts = parse_url($url);

                if (
                    !is_array($parts)
                    || empty($parts['scheme'])
                    || empty($parts['host'])
                    || !in_array(strtolower($parts['scheme']), ['http', 'https'], true)
                    || filter_var($url, FILTER_VALIDATE_URL) === false
                ) {
                    return null;
                }

                return $url;
            };

            $ads = json_decode((string) $value, true);

            if (!is_array($ads)) {
                return [];
            }

            $result = [];

            foreach ($ads as $ad) {
                if (!is_array($ad)) {
                    continue;
                }

                $image = $normalizeUrl($ad['image'] ?? null);
                $url = $normalizeUrl($ad['url'] ?? null);

                if ($image === null || $url === null) {
                    continue;
                }

                // Merchants' names are intentionally never exposed to the forum payload.
                $result[] = [
                    'image' => $image,
                    'url' => $url,
                ];
            }

            return $result;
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
        ->js(__DIR__ . '/js/dist/admin.js')
        ->css(__DIR__ . '/js/less/admin.less'),
];
