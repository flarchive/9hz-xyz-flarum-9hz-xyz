<?php

namespace Flarum9HzXyz\Slug;

use Flarum\Database\AbstractModel;
use Flarum\Discussion\IdWithTransliteratedSlugDriver;
use Flarum\Discussion\DiscussionRepository;
use Flarum\Http\SlugDriverInterface;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;

/**
 * Discussion URL slug driver that uses the numeric discussion ID.
 * Integrated from pipecraft/flarum-ext-id-slug.
 *
 * @implements SlugDriverInterface<\Flarum\Discussion\Discussion>
 */
class IdSlugDriver implements SlugDriverInterface
{
    public function __construct(
        protected DiscussionRepository $discussions,
        protected SettingsRepositoryInterface $settings,
        protected IdWithTransliteratedSlugDriver $defaultDriver
    ) {
    }

    public function toSlug(AbstractModel $instance): string
    {
        if ($this->isEnabled()) {
            return (string) $instance->id;
        }

        return $this->defaultDriver->toSlug($instance);
    }

    public function fromSlug(string $slug, User $actor): AbstractModel
    {
        if (!$this->isEnabled()) {
            return $this->defaultDriver->fromSlug($slug, $actor);
        }

        if (str_contains($slug, '-')) {
            $slug = explode('-', $slug)[0];
        }

        return $this->discussions->findOrFail($slug, $actor);
    }

    protected function isEnabled(): bool
    {
        return (bool) $this->settings->get('flarum-9hz-xyz.id_slug_enabled', true);
    }
}
