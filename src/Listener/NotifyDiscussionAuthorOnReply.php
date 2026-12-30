<?php

namespace Flarum9HzXyz\Listener;

use Flarum\Approval\Event\PostWasApproved;
use Flarum\Notification\Notification;
use Flarum\Post\Event\Posted;
use Flarum\Post\Post;
use Flarum\Subscriptions\Notification\NewPostBlueprint;
use Flarum9HzXyz\Notification\DiscussionAuthorReplyBlueprint;

class NotifyDiscussionAuthorOnReply
{
    public function handlePosted(Posted $event): void
    {
        $this->notifyDiscussionAuthor($event->post);
    }

    public function handleApproved(PostWasApproved $event): void
    {
        $this->notifyDiscussionAuthor($event->post);
    }

    private function notifyDiscussionAuthor(Post $post): void
    {
        if ((int) $post->number <= 1) {
            return;
        }

        $discussion = $post->discussion;

        if (
            !$discussion ||
            !$discussion->user_id ||
            (int) $discussion->user_id === (int) $post->user_id
        ) {
            return;
        }

        $author = $discussion->user;

        if (!$author || !$post->isVisibleTo($author)) {
            return;
        }

        $nativeAlertEnabled = $author->shouldAlert(NewPostBlueprint::getType());

        if ($discussion->stateFor($author)->subscription === 'follow' && $nativeAlertEnabled) {
            return;
        }

        $blueprint = new DiscussionAuthorReplyBlueprint($post);
        $standardBlueprint = new NewPostBlueprint($post);

        if (
            Notification::matchingBlueprint($blueprint)->where('user_id', $author->id)->exists() ||
            (
                $nativeAlertEnabled &&
                Notification::matchingBlueprint($standardBlueprint)->where('user_id', $author->id)->exists()
            )
        ) {
            return;
        }

        if (!$author->shouldAlert(DiscussionAuthorReplyBlueprint::getType())) {
            return;
        }

        // Insert this separately typed alert so subscriber syncs and preferences do not suppress it.
        Notification::notify([$author], $blueprint);
    }
}
