<?php

namespace Flarum9HzXyz\Notification;

use Flarum\Subscriptions\Notification\NewPostBlueprint;

class DiscussionAuthorReplyBlueprint extends NewPostBlueprint
{
    public static function getType(): string
    {
        return 'flarum9hzXyzDiscussionAuthorReply';
    }
}
