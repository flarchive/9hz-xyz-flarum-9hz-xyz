<?php

namespace Flarum9HzXyz\Title;

class DiscussionTitleGenerator
{
    private const MAX_TITLE_LENGTH = 30;

    private const MIN_TITLE_LENGTH = 3;

    private const DANGLING_END_CHARS = [
        '的', '了', '和', '与', '及', '或', '而', '但', '在', '是', '有', '把', '被',
        '让', '从', '到', '对', '为', '将', '就', '也', '都', '很', '更', '最', '又',
        '再', '并', '且', '等', '吗', '呢', '吧', '啊', '哦',
    ];

    private const LEADING_CONNECTIVES = [
        '与此同时', '除此之外', '不仅如此', '另一方面',
        '并且', '而且', '以及', '同时', '另外', '此外', '因此', '所以', '但是', '然而',
        '不过', '然后', '随后', '接着', '于是', '首先', '其次', '其中', '从而', '进而',
        '或是', '还是', '或者', '及其', '就是',
        '并', '且', '而', '但', '也', '又', '再', '就', '则',
    ];

    private const STOP_WORDS = [
        '一个', '这个', '那个', '没有', '因为', '所以', '但是', '如果', '已经', '还是',
        '自己', '可以', '觉得', '感觉', '我们', '他们', '大家', '一下', '现在', '今天',
        '不是', '就是', '可能', '这里', '非常', '这样', '需要', '什么', '请问', '你好',
        '您好', '求助', '的', '了', '和', '是', '在', '有', '我', '你', '他', '她',
        '们', '吗', '呢', '吧', '啊', '哦', '都', '也', '还', '就', '而', '但',
        '及', '与', '或', '被', '把', '让', '从', '到', '对', '为', '以', '上',
        '下', '中', '并', '且', '所', '其', '这', '那', '如', '若', '将', '已',
        '很', '更', '最', '才', '又', '再', '没', '不', '个', '种', '些', '怎么',
        'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was',
        'were', 'you', 'your', 'has', 'had', 'but', 'not', 'can', 'could', 'would',
        'should', 'will', 'what', 'when', 'where', 'which', 'who', 'how', 'why',
    ];

    public static function generate(?string $content): ?string
    {
        if (!is_string($content) || trim($content) === '') {
            return null;
        }

        $text = self::cleanContent($content);
        if ($text === '') {
            return null;
        }

        $sentences = preg_split(
            '/(?<=[。！？!?；;])(?=\s*[\p{Han}\p{L}\p{N}])|(?<=[.!?])\s+|\R+/u',
            $text,
            -1,
            PREG_SPLIT_NO_EMPTY
        );

        if (!$sentences) {
            $sentences = [$text];
        }

        $candidates = [];
        $termFrequencies = [];

        foreach ($sentences as $sentence) {
            $sentence = self::normalizeSentence($sentence);
            $length = mb_strlen($sentence, 'UTF-8');

            if ($length < self::MIN_TITLE_LENGTH) {
                continue;
            }

            $terms = array_values(array_unique(self::terms($sentence)));
            $candidates[] = [
                'sentence' => $sentence,
                'length' => $length,
                'terms' => $terms,
            ];

            foreach ($terms as $term) {
                $termFrequencies[$term] = ($termFrequencies[$term] ?? 0) + 1;
            }
        }

        if (!$candidates) {
            return null;
        }

        $bestSentence = null;
        $bestScore = -INF;

        foreach ($candidates as $index => $candidate) {
            $terms = $candidate['terms'];

            if (!$terms) {
                $score = 0;
            } else {
                $termScore = 0;
                foreach ($terms as $term) {
                    $termScore += 1 + log($termFrequencies[$term]);
                }

                $score = $termScore / sqrt(count($terms));
            }

            $score += min($candidate['length'], 40) / 80;
            $score *= 1 / (1 + $index * 0.04);

            if ($score > $bestScore) {
                $bestScore = $score;
                $bestSentence = $candidate['sentence'];
            }
        }

        if (strcasecmp($bestSentence, 'Image description') === 0) {
            return '图片分享';
        }

        return self::titleFromSentence($bestSentence, array_count_values(self::terms($text)));
    }

    private static function cleanContent(string $content): string
    {
        $content = preg_replace('/```[\s\S]*?```|~~~[\s\S]*?~~~/u', ' ', $content);
        $content = preg_replace('/\[quote(?:=[^\]]*)?\].*?\[\/quote\]/isu', ' ', $content);
        $content = preg_replace('/<blockquote\b[^>]*>[\s\S]*?<\/blockquote>/iu', ' ', $content);
        $content = preg_replace('/^[ \t]*>.*$/mu', ' ', $content);
        $content = self::removeNumberedImageCaptionSuffixes($content);
        $content = preg_replace('/!\[([^\]]*)\]\([^)]+\)/u', ' $1 ', $content);
        $content = preg_replace('/\[([^\]]+)\]\([^)]+\)/u', ' $1 ', $content);
        $content = preg_replace('/https?:\/\/\S+/iu', ' ', $content);
        $content = strip_tags($content);
        $content = html_entity_decode($content, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $content = preg_replace('/(?:\*\*|__|~~|[`*_~])/u', ' ', $content);
        $content = preg_replace('/^[ \t]*(?:[-+*]|\d+[.)])[ \t]+/mu', ' ', $content);

        return trim(preg_replace('/[\p{Z}\t ]+/u', ' ', $content));
    }

    private static function removeNumberedImageCaptionSuffixes(string $content): string
    {
        preg_match_all('/!\[([^\]]*)\]\([^)]+\)/u', $content, $matches);

        $captionNumbers = [];
        foreach ($matches[1] as $caption) {
            if (preg_match('/^(.+?)([0-9]+)$/u', trim($caption), $parts)) {
                $stem = rtrim($parts[1]);
                $captionNumbers[$stem][(int) $parts[2]] = true;
            }
        }

        $numberedStems = [];
        foreach ($captionNumbers as $stem => $numbers) {
            if (isset($numbers[1], $numbers[2])) {
                $numberedStems[$stem] = true;
            }
        }

        if (!$numberedStems) {
            return $content;
        }

        return preg_replace_callback(
            '/!\[([^\]]*)\]\(([^)]+)\)/u',
            function ($matches) use ($numberedStems) {
                if (preg_match('/^(.+?)([0-9]+)$/u', trim($matches[1]), $parts)) {
                    $stem = rtrim($parts[1]);
                    if (isset($numberedStems[$stem])) {
                        $matches[1] = $stem;
                    }
                }

                return '![' . $matches[1] . '](' . $matches[2] . ')';
            },
            $content
        );
    }

    private static function terms(string $sentence): array
    {
        preg_match_all('/[\p{Han}]+|[a-z0-9][a-z0-9+#._-]*/iu', $sentence, $matches);

        $stopWords = array_fill_keys(self::STOP_WORDS, true);
        $terms = [];

        foreach ($matches[0] as $token) {
            if (preg_match('/^\p{Han}+$/u', $token)) {
                $characters = preg_split('//u', $token, -1, PREG_SPLIT_NO_EMPTY);

                for ($i = 0, $count = count($characters) - 1; $i < $count; $i++) {
                    $term = $characters[$i] . $characters[$i + 1];
                    if (!isset($stopWords[$term])) {
                        $terms[] = $term;
                    }
                }
            } else {
                $term = strtolower($token);
                if (strlen($term) > 2 && !isset($stopWords[$term])) {
                    $terms[] = $term;
                }
            }
        }

        return $terms;
    }

    private static function normalizeSentence(string $sentence): string
    {
        $sentence = trim($sentence);
        $sentence = preg_replace('/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/u', '', $sentence);

        return trim(preg_replace('/[\p{Z}\s]+/u', ' ', $sentence));
    }

    private static function titleFromSentence(string $sentence, array $termFrequencies): ?string
    {
        $clauses = preg_split('/[，,、；;：:]+/u', $sentence, -1, PREG_SPLIT_NO_EMPTY);
        $entries = [];

        if ($clauses && count($clauses) > 1) {
            foreach ($clauses as $clauseIndex => $clause) {
                $rawTitle = self::trimLeadingConnectives(self::sanitizeTitleText($clause));

                if (mb_strlen($rawTitle, 'UTF-8') >= self::MIN_TITLE_LENGTH) {
                    $entries[] = ['raw' => $rawTitle, 'index' => $clauseIndex];
                }
            }
        }

        if (!$entries) {
            $rawTitle = self::sanitizeTitleText($sentence);

            if (mb_strlen($rawTitle, 'UTF-8') >= self::MIN_TITLE_LENGTH) {
                $entries[] = ['raw' => $rawTitle, 'index' => 0];
            }
        }

        $bestTitle = null;
        $bestScore = -INF;

        foreach ($entries as $entry) {
            $rawTitle = $entry['raw'];
            $rawLength = mb_strlen($rawTitle, 'UTF-8');
            $title = self::shortenTitle($rawTitle);

            if ($title === null) {
                continue;
            }

            $terms = array_values(array_unique(self::terms($title)));

            if (!$terms) {
                $score = 0.5;
            } else {
                $termScore = 0;
                foreach ($terms as $term) {
                    $termScore += 1 + log($termFrequencies[$term] ?? 1);
                }

                $score = $termScore / sqrt(count($terms));
            }

            $score += min(mb_strlen($title, 'UTF-8'), 24) / 48;

            if ($rawLength > self::MAX_TITLE_LENGTH) {
                // 在空格等边界处截断时惩罚较轻，硬截断中文时进一步降低优先级
                $score *= mb_strlen($title, 'UTF-8') <= self::MAX_TITLE_LENGTH - 2 ? 0.95 : 0.7;
            }

            $score *= 1 / (1 + $entry['index'] * 0.05);

            if ($score > $bestScore) {
                $bestScore = $score;
                $bestTitle = $title;
            }
        }

        return $bestTitle;
    }

    private static function sanitizeTitleText(string $text): string
    {
        // 去除所有标点符号和符号字符并折叠空白，保证标题中没有标点
        $text = preg_replace('/[\p{P}\p{S}]+/u', ' ', $text);
        $text = preg_replace('/[\p{Z}\s]+/u', ' ', (string) $text);
        // 中文字符之间不需要保留空格
        $text = preg_replace('/(?<=\p{Han}) (?=\p{Han})/u', '', (string) $text);

        return trim((string) $text);
    }

    private static function trimLeadingConnectives(string $title): string
    {
        $changed = true;

        while ($changed) {
            $changed = false;

            foreach (self::LEADING_CONNECTIVES as $connective) {
                if (mb_strpos($title, $connective, 0, 'UTF-8') !== 0) {
                    continue;
                }

                $trimmed = ltrim(mb_substr($title, mb_strlen($connective, 'UTF-8'), mb_strlen($title, 'UTF-8'), 'UTF-8'));

                if (mb_strlen($trimmed, 'UTF-8') >= self::MIN_TITLE_LENGTH) {
                    $title = $trimmed;
                    $changed = true;
                    break;
                }
            }
        }

        return $title;
    }

    private static function shortenTitle(string $title): ?string
    {
        $title = trim($title);
        $length = mb_strlen($title, 'UTF-8');

        if ($length <= self::MAX_TITLE_LENGTH) {
            return $length >= self::MIN_TITLE_LENGTH ? $title : null;
        }

        $shortened = mb_substr($title, 0, self::MAX_TITLE_LENGTH, 'UTF-8');

        // 优先在空格处截断，避免把英文单词或短语从中间切开
        $lastSpace = mb_strrpos($shortened, ' ');
        if ($lastSpace !== false && $lastSpace >= self::MIN_TITLE_LENGTH) {
            $shortened = mb_substr($shortened, 0, $lastSpace, 'UTF-8');
        }

        $shortened = self::trimDanglingEnd($shortened);

        if (mb_strlen($shortened, 'UTF-8') < self::MIN_TITLE_LENGTH) {
            return null;
        }

        return $shortened;
    }

    private static function trimDanglingEnd(string $title): string
    {
        $title = trim($title);
        $dangling = array_fill_keys(self::DANGLING_END_CHARS, true);

        do {
            $previous = $title;

            // 去掉截断后末尾残留的英文虚词（如 “The”）
            $stripped = preg_replace('/\s+(?:the|a|an|of|and|or|to|in|on|at|for|with|by|from|is|are|was|were|be|as|that|this|it|its)\s*$/iu', '', $title);
            if (is_string($stripped) && mb_strlen($stripped, 'UTF-8') >= self::MIN_TITLE_LENGTH) {
                $title = trim($stripped);
            }

            if ($title !== $previous) {
                continue;
            }

            $characters = preg_split('//u', $title, -1, PREG_SPLIT_NO_EMPTY);
            if ($characters && count($characters) > self::MIN_TITLE_LENGTH && isset($dangling[$characters[count($characters) - 1]])) {
                array_pop($characters);
                $title = trim(implode('', $characters));
            }
        } while ($title !== $previous);

        return $title;
    }
}
