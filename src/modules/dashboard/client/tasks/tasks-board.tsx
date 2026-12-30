import {
  createUniqueId,
  Errored,
  For,
  isPending,
  lazy,
  Loading,
  Repeat,
  Show,
  type Component,
} from "solid-js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import { BOOKMARK_STATUSES, type TaskStatus } from "../../contract";
import {
  createSelectTasksResource,
  useTasksContext,
  type TaskPageStateEntry,
  type TaskResourceItem,
} from "../data-contexts/tasks-context";
import { Card, CardActions, CardBody, CardDescription, CardTitle } from "~/ui/card/card";
import { formatArtistsNames, formatDate } from "~/integrations/i18n/formatters";
import { m } from "~/paraglide/messages.js";
import { AlbumImage } from "../primitives/album-card-fragments";
import { parseImages, parseSimplifiedArtist } from "../primitives/parsers";
import { Button } from "~/ui/button/button";
import { useStatusTranslations } from "../primitives/use-status-translations";
import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";
import { StartTaskPlaybackButton } from "../primitives/start-playback-button";
import { Skeleton } from "~/ui/skeleton/skeleton";
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { InfoIcon } from "~/ui/icons/info-icon";
import { LazyDialogTrigger } from "~/ui/dialog/lazy-dialog-trigger";

const UpdateTaskDialog = lazy(() => import("./update-task-dialog"));
const DeleteTaskDialog = lazy(() => import("./delete-task-dialog"));
const TaskDetailsDialog = lazy(() => import("../currently-playing-section/details-dialog"), {
  export: "TaskDetailsDialog",
});

export const TasksBoard: Component = () => {
  return (
    <div class="grid grid-cols-[repeat(3,minmax(38.125rem,1fr))] p-4 max-w-full overflow-auto items-stretch gap-2">
      <For each={BOOKMARK_STATUSES}>{(status) => <TasksColumn status={status} />}</For>
    </div>
  );
};

type TasksColumnProps = {
  status: TaskStatus;
};

const TasksColumn: Component<TasksColumnProps> = (props) => {
  const tasksContext = useTasksContext();

  const statusTranslations = useStatusTranslations();

  const tasksColumn = () => tasksContext.columns[props.status];

  const headingId = createUniqueId();

  const onShuffleClick = () => {
    tasksColumn().updateSeed();
  };

  return (
    <div class="flex flex-col gap-4 not-last:border-r-2 border-base-300 p-4">
      <div class="flex items-center justify-center gap-2">
        <h2 id={headingId} class="text-md uppercase text-center">
          {statusTranslations(props.status)}
        </h2>
        <Button aria-label={m.task_shuffle()} onClick={onShuffleClick} size="xs" variant="ghost">
          {m.task_shuffle()}
        </Button>
      </div>

      <Loading fallback={<SkeletonFragment />}>
        <For each={tasksColumn().pageEntries} keyed={(entry) => entry.page}>
          {(entry) => (
            <TaskColumnLoader entry={entry()} labelledBy={headingId} status={props.status} />
          )}
        </For>
      </Loading>
    </div>
  );
};

type TaskColumnLoaderProps = {
  status: TaskStatus;
  labelledBy: string;
  entry: TaskPageStateEntry;
};

const TaskColumnLoader: Component<TaskColumnLoaderProps> = (props) => {
  const tasksContext = useTasksContext();

  const tasks = createSelectTasksResource(() => ({
    revision: props.entry.revision,
    page: props.entry.page,
    startSeed: props.entry.startSeed,
    status: props.status,
  }));

  const isLast = () => props.entry.page === tasksContext.columns[props.status].pageCount() - 1;
  const isLoadingMore = () => isPending(() => tasksContext.columns[props.status].pageCount());

  return (
    <Errored fallback={InlineErrorFallback}>
      <TaskColumnFragment page={props.entry.page} tasks={tasks.items} />
      <Show when={isLast() && tasks.hasNext}>
        <ColumnLoadMore
          labelledBy={props.labelledBy}
          status={props.status}
          isLoading={isLoadingMore()}
        />
      </Show>
    </Errored>
  );
};

type TaskColumnFragmentProps = {
  page: number;
  tasks: readonly TaskResourceItem[];
};

const TaskColumnFragment: Component<TaskColumnFragmentProps> = (props) => {
  return (
    <ul class="flex flex-row flex-wrap gap-4">
      <For each={props.tasks} keyed={(task) => task.id}>
        {(task) => <TaskColumnItem page={props.page} task={task()} />}
      </For>
    </ul>
  );
};

type ColumnLoadMoreProps = {
  status: TaskStatus;
  labelledBy: string;
  isLoading: boolean;
};

const ColumnLoadMore: Component<ColumnLoadMoreProps> = (props) => {
  const tasksContext = useTasksContext();

  const onClick = () => {
    tasksContext.columns[props.status].loadMore();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- role="group" labels the load-more control without fieldset styling side effects
    <div class="flex justify-center" role="group" aria-labelledby={props.labelledBy}>
      <Button
        disabled={props.isLoading}
        isLoading={props.isLoading}
        onClick={onClick}
        size="sm"
        variant="outline"
      >
        {m.common_load_more()}
      </Button>
    </div>
  );
};

type TaskColumnItemProps = {
  page: number;
  task: TaskResourceItem;
};

const TaskColumnItem: Component<TaskColumnItemProps> = (props) => {
  return (
    <li class="min-w-xl w-full">
      <Card side>
        <AlbumImage images={parseImages(props.task.preview)} size={300} alt={props.task.title} />
        <CardBody>
          <CardTitle component="span">{props.task.title}</CardTitle>
          <CardDescription>
            {formatArtistsNames(parseSimplifiedArtist(props.task.spotifyArtists))}
          </CardDescription>
          <InfoRowContainer class="pb-5">
            <InfoRowItem
              name={m.task_release_date()}
              value={props.task.releaseDate ? formatDate(props.task.releaseDate) : undefined}
            />
            <InfoRowItem name={m.task_note()} value={props.task.note ?? undefined} />
            <InfoRowItem
              name={m.task_rate()}
              value={props.task.rate !== null ? String(props.task.rate) : undefined}
            />
            <InfoRowItem name={m.task_done_at()} value={props.task.doneAt ?? undefined} />
          </InfoRowContainer>
          <CardActions>
            <StartTaskPlaybackButton task={props.task} />
            <LazyDialogTrigger
              color="secondary"
              dialog={UpdateTaskDialog}
              dialogProps={{ page: props.page, task: props.task }}
              errorFallback={InlineErrorFallback}
              signalName="updateTaskDialog.open"
              size="sm"
            >
              <PencilIcon class="size-4" />
              {m.common_update()}
            </LazyDialogTrigger>
            <LazyDialogTrigger
              color="warning"
              dialog={DeleteTaskDialog}
              dialogProps={{ page: props.page, task: props.task }}
              errorFallback={InlineErrorFallback}
              signalName="deleteTaskDialog.open"
              size="sm"
            >
              <TrashIcon class="size-4" />
              {m.common_delete()}
            </LazyDialogTrigger>
            <LazyDialogTrigger
              color="info"
              dialog={TaskDetailsDialog}
              dialogProps={{ task: props.task }}
              errorFallback={InlineErrorFallback}
              signalName="taskDetailsDialog.open"
              size="sm"
            >
              <InfoIcon class="size-4" />
              {m.task_details_more()}
            </LazyDialogTrigger>
          </CardActions>
        </CardBody>
      </Card>
    </li>
  );
};

const SkeletonFragment: Component = () => {
  return (
    <ul class="flex flex-row flex-wrap gap-4">
      <Repeat count={4}>{() => <SkeletonItem />}</Repeat>
    </ul>
  );
};

const SkeletonItem: Component = () => {
  return (
    <li class="min-w-xl w-full">
      <Card side>
        <Skeleton class="h-75 w-75 min-w-72" />
        <CardBody>
          <Skeleton class="h-7" />
          <Skeleton class="h-5" />
          <Skeleton class="h-5 pb-5" />
          <CardActions class="pt-5">
            <Skeleton class="h-8 w-19" />
            <Skeleton class="h-8 w-21" />
            <Skeleton class="h-8 w-21" />
            <Skeleton class="h-8 w-19" />
          </CardActions>
        </CardBody>
      </Card>
    </li>
  );
};
