<?php

namespace Flarum9HzXyz\Api\Controller;

use Flarum\Discussion\DiscussionRepository;
use Flarum\Http\RequestUtil;
use Illuminate\Support\Carbon;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;

class UnreadDiscussionCountController implements RequestHandlerInterface
{
    protected $discussions;

    public function __construct(DiscussionRepository $discussions)
    {
        $this->discussions = $discussions;
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);
        $actor->assertRegistered();

        $params = $request->getQueryParams();
        $since = filter_var($params['since'] ?? null, FILTER_VALIDATE_INT);

        if ($since === false) {
            return new JsonResponse(['error' => 'A valid since timestamp is required.'], 400);
        }

        $query = $this->discussions->query()
            ->whereVisibleTo($actor)
            ->where('discussions.last_posted_at', '>', Carbon::createFromTimestamp($since / 1000, 'UTC'))
            ->where('discussions.last_posted_at', '>', $actor->marked_all_as_read_at ?: 0)
            ->whereNotIn('discussions.id', $this->discussions->getReadIdsQuery($actor));

        $excludeIds = [];
        $exclude = $params['exclude'] ?? [];
        foreach (is_array($exclude) ? $exclude : [$exclude] as $id) {
            $id = filter_var($id, FILTER_VALIDATE_INT);

            if ($id !== false && $id > 0) {
                $excludeIds[] = $id;
            }
        }

        if ($excludeIds) {
            $query->whereNotIn('discussions.id', array_unique($excludeIds));
        }

        return new JsonResponse(['count' => (int) $query->count()]);
    }
}
