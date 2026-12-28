"use client";
import { FolderGit2 as HeaderIcon } from "lucide-react";
import { HoldButton } from "@/components/ui/commit-controls";
import { readResult, RateLimitError } from "@/lib/action-result";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { repositoryReviewReadiness } from "@/modules/repository/actions";
import { IndexProgress } from "@/modules/repository/components/index-progress";
import { ReviewControls } from "@/modules/repository/components/review-controls";

import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Empty, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Blobatar } from "@/components/ui/blobatar";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState } from "@/components/ErrorState";

import { ExternalLink, Star, Search } from "lucide-react";

import { useState, useEffect, useRef } from "react";
import { useRepositories } from "@/modules/repository/hooks/useRepository";
import { RepositoryListSkeleton } from "@/modules/repository/components/repository-skeleton";
import { useConnectRepository } from "@/modules/repository/hooks/useConnectRepository";

interface Repository {
  id: string;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  topics: string[];
  isConnected: boolean;
  previouslyConnected?: boolean;
}

const RepositoryPage = () => {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetchNextPageError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useRepositories();

  const { mutate: connectRepository } = useConnectRepository();

  const [searchQuery, setSearchQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [sortBy, setSortBy] = useState("stars_desc");
  const [localConnectingId, setLocalConnectingId] = useState<string | null>(
    null,
  );

  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          !isError &&
          entries[0].isIntersecting &&
          hasNextPage &&
          !isFetchingNextPage
        ) {
          fetchNextPage();
        }
      },
      {
        threshold: 0.1,
      },
    );

    const currentTarget = observerTarget.current;

    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [isError, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allRepositories = useMemo(
    () => data?.pages.flatMap((page) => page) || [],
    [data?.pages],
  );

  const uniqueLanguages = useMemo(() => {
    const langs = new Set<string>();
    allRepositories.forEach((repo: Repository) => {
      if (repo.language) langs.add(repo.language);
    });
    return Array.from(langs).sort();
  }, [allRepositories]);

  const filteredRepositories = useMemo(() => {
    const result = allRepositories.filter((repo: Repository) => {
      const matchesQuery =
        repo.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        repo.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesLanguage =
        language === "all" ||
        repo.language?.toLowerCase() === language.toLowerCase();
      return matchesQuery && matchesLanguage;
    });

    if (sortBy === "stars_desc") {
      result.sort((a, b) => b.stargazers_count - a.stargazers_count);
    } else if (sortBy === "stars_asc") {
      result.sort((a, b) => a.stargazers_count - b.stargazers_count);
    } else if (sortBy === "name_asc") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "name_desc") {
      result.sort((a, b) => b.name.localeCompare(a.name));
    }

    return result;
  }, [allRepositories, searchQuery, language, sortBy]);

  const readinessIds = filteredRepositories
    .filter((repo) => repo.isConnected)
    .map((repo) => String(repo.id));
  const readinessQueries = useQueries({
    queries: Array.from(
      { length: Math.ceil(readinessIds.length / 50) },
      (_, index) => {
        const ids = readinessIds.slice(index * 50, (index + 1) * 50);
        return {
          queryKey: ["repository-review-readiness", ids],
          queryFn: async () => readResult(await repositoryReviewReadiness(ids)),
          refetchInterval: (query: {
            state: {
              error: Error | null;
              data?: Extract<
                Awaited<ReturnType<typeof repositoryReviewReadiness>>,
                unknown[]
              >;
            };
          }) =>
            query.state.error instanceof RateLimitError
              ? query.state.error.retryAfterSeconds * 1000 + 250
              : query.state.data?.some(
                    (repo) => repo.pending && !repo.scheduledAt,
                  )
                ? 5000
                : 30000,
          refetchIntervalInBackground: false,
        };
      },
    ),
  });
  const readiness = new Map(
    readinessQueries.flatMap(({ data }) =>
      (data ?? []).map((repo) => [repo.githubId, repo] as const),
    ),
  );

  const handleConnect = (repo: Repository) => {
    setLocalConnectingId(repo.id);
    connectRepository(
      {
        owner: repo.full_name.split("/")[0],
        repo: repo.name,
        githubId: Number(repo.id),
      },
      {
        onSettled: () => {
          setLocalConnectingId(null);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto">
      <PageHeader
        icon={<HeaderIcon />}
        title="Repositories"
        description="Disconnecting frees a slot. Past reviews and usage stay on your account."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto] rounded-2xl border bg-card p-3">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            aria-label="Search repositories"
            placeholder="Search repositories"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10"
          />
        </div>

        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger className="w-full lg:w-[175px] !h-10">
            <SelectValue placeholder="Language" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Languages</SelectItem>
            {uniqueLanguages.map((lang) => (
              <SelectItem key={lang} value={lang.toLowerCase()}>
                {lang}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full lg:w-[175px] !h-10">
            <SelectValue placeholder="Sort By" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="stars_desc">Stars (High to Low)</SelectItem>
            <SelectItem value="stars_asc">Stars (Low to High)</SelectItem>
            <SelectItem value="name_asc">Name (A-Z)</SelectItem>
            <SelectItem value="name_desc">Name (Z-A)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div
        className="grid grid-cols-1 gap-4"
        role="feed"
        aria-busy={isFetchingNextPage}
      >
        {isLoading && (
          <div className="flex justify-center p-8">
            <Spinner className="size-8 text-muted-foreground" />
          </div>
        )}
        {isError && (
          <ErrorState
            title="Error Loading Repositories"
            message={
              error instanceof RateLimitError
                ? error.message
                : "Failed to load repositories. Please try again."
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void (isFetchNextPageError ? fetchNextPage() : refetch())
              }
            >
              Try again
            </Button>
          </ErrorState>
        )}
        {!isLoading && !isError && filteredRepositories.length === 0 && (
          <Empty className="my-8">
            <EmptyTitle>No repositories found</EmptyTitle>
            <EmptyDescription>
              Try adjusting your search or filters.
            </EmptyDescription>
          </Empty>
        )}

        {readinessQueries.some((query) => query.isError) && (
          <p className="px-3 text-sm text-muted-foreground" role="status">
            Index status unavailable. Retrying automatically.
          </p>
        )}
        {filteredRepositories.map((repo: Repository) => (
          <SpotlightCard
            key={repo.id}
            className="transition-colors duration-200"
          >
            <CardHeader>
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Blobatar
                      name={String(repo.id)}
                      className="h-8 w-8 rounded-lg"
                      blobatar={{ animate: "hover" }}
                    />
                    <CardTitle className="text-lg [overflow-wrap:anywhere]">
                      {repo.name}
                    </CardTitle>

                    {repo.language && (
                      <Badge
                        variant="outline"
                        className="bg-secondary text-primary-text"
                      >
                        {repo.language}
                      </Badge>
                    )}

                    {repo.isConnected && (
                      <Badge
                        variant="default"
                        className="bg-success/10 text-success hover:bg-success/20 border-success/20"
                      >
                        Connected
                      </Badge>
                    )}
                    {readiness.has(String(repo.id)) && (
                      <Badge variant="outline">
                        {readiness.get(String(repo.id))?.label}
                      </Badge>
                    )}

                    <div className="flex items-center text-muted-foreground text-sm gap-1 ml-auto md:ml-2">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span>{repo.stargazers_count}</span>
                    </div>
                  </div>

                  {(() => {
                    const controls = readiness.get(String(repo.id));
                    return (
                      controls && (
                        <>
                          <IndexProgress status={controls} />
                          <ReviewControls {...controls} />
                        </>
                      )
                    );
                  })()}

                  {repo.description && (
                    <CardDescription className="line-clamp-2">
                      {repo.description}
                    </CardDescription>
                  )}

                  {repo.topics && repo.topics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {repo.topics.slice(0, 5).map((topic: string) => (
                        <Badge
                          key={topic}
                          variant="secondary"
                          className="text-xs font-normal opacity-80"
                        >
                          {topic}
                        </Badge>
                      ))}
                      {repo.topics.length > 5 && (
                        <Badge
                          variant="secondary"
                          className="text-xs font-normal opacity-80"
                        >
                          +{repo.topics.length - 5}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 md:self-start shrink-0">
                  <Button
                    variant="outline"
                    size="icon"
                    asChild
                    className="h-9 w-9"
                  >
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${repo.name} on GitHub`}
                    >
                      <ExternalLink className="h-4 w-4 text-muted-foreground" />
                    </a>
                  </Button>

                  {repo.isConnected ? (
                    <Button disabled variant="secondary">
                      Connected
                    </Button>
                  ) : (
                    <HoldButton
                      label={repo.previouslyConnected ? "reconnect" : "connect"}
                      onConfirm={() => handleConnect(repo)}
                      busy={localConnectingId === repo.id}
                      disabled={localConnectingId !== null}
                    />
                  )}
                </div>
              </div>
            </CardHeader>
          </SpotlightCard>
        ))}
      </div>

      <div ref={observerTarget} className="py-4">
        {isFetchingNextPage && <RepositoryListSkeleton />}

        {!hasNextPage && allRepositories.length > 0 && (
          <div aria-live="polite">
            <p className="text-center text-sm text-muted-foreground mt-4">
              You&apos;ve reached the end of your repositories.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RepositoryPage;
