import {
  action,
  createOptimistic,
  createSignal,
  createUniqueId,
  Errored,
  For,
  isPending,
  Loading,
  Repeat,
  Show,
  type Component,
} from "solid-js";
import { InlineErrorFallback } from "~/modules/common/error-fallback";
import type { TaskStatus } from "./primitives/validation";
import {
  createSelectTasksResource,
  useTasksContext,
  type TaskPageStateEntry,
  type TaskResourceItem,
} from "./data-contexts/tasks-context";
import { BOOKMARK_STATUSES } from "./primitives/constansts";
import { Card, CardActions, CardBody, CardDescription, CardTitle } from "~/ui/card/card";
import { AlertDialog } from "~/ui/alert-dialog/alert-dialog";
import { useI18n } from "~/integrations/i18n";
import {
  closeDialog,
  Dialog,
  DialogActions,
  DialogBackdrop,
  DialogBox,
  DialogClose,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "~/ui/dialog/dialog";
import { TrashIcon } from "~/ui/icons/trash-icon";
import { parseResponse } from "hono/client";
import { useHonoClientContext } from "~/integrations/hono-client/hono-client-context";
import { AlbumImage } from "./primitives/album-card-fragments";
import { parseImages, parseSimplifiedArtist } from "./primitives/parsers";

import * as v from "valibot";
import { TaskFields, taskFieldsSchema } from "./task-fields";
import {
  parseFormException,
  parseFormValidationError,
  transformFormData,
  type FormIssues,
} from "~/ui/utils/forms";
import type { JSX } from "@solidjs/web";
import { PencilIcon } from "~/ui/icons/pencil-icon";
import { Button } from "~/ui/button/button";

import { useStatusTranslations } from "./primitives/use-status-translations";
import { InfoRowContainer, InfoRowItem } from "~/ui/info-row/info-row";
import { TaskDetailsDialog } from "./currently-playing-section/details-dialog";
import { StartTaskPlaybackButton } from "./primitives/start-playback-button";
import { Skeleton } from "~/ui/skeleton/skeleton";

type FormSubmitEvent = Parameters<JSX.EventHandler<HTMLFormElement, SubmitEvent>>[0];

export const TasksBoard: Component = () => {
  return (
    <div class="grid grid-cols-[auto_auto_auto] p-4 max-w-full overflow-auto items-stretch gap-2">
      <For each={BOOKMARK_STATUSES}>{(status) => <TasksColumn status={status} />}</For>
    </div>
  );
};

type TasksColumnProps = {
  status: TaskStatus;
};

const TasksColumn: Component<TasksColumnProps> = (props) => {
  const { t } = useI18n();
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
        <Button aria-label={t("task.shuffle")} onClick={onShuffleClick} size="xs" variant="ghost">
          {t("task.shuffle")}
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
      <TaskColumnFragment tasks={tasks.items} />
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
  tasks: readonly TaskResourceItem[];
};

const TaskColumnFragment: Component<TaskColumnFragmentProps> = (props) => {
  return (
    <ul class="flex flex-row flex-wrap gap-4">
      <For each={props.tasks} keyed={(task) => task.id}>
        {(task) => <TaskColumnItem task={task()} />}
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
  const { t } = useI18n();

  const tasksContext = useTasksContext();

  const onClick = () => {
    tasksContext.columns[props.status].loadMore();
  };

  return (
    <div class="flex justify-center" role="group" aria-labelledby={props.labelledBy}>
      <Button
        disabled={props.isLoading}
        isLoading={props.isLoading}
        onClick={onClick}
        size="sm"
        variant="outline"
      >
        {t("common.loadMore")}
      </Button>
    </div>
  );
};

type TaskColumnItemProps = {
  task: TaskResourceItem;
};

const TaskColumnItem: Component<TaskColumnItemProps> = (props) => {
  const { t, formatters } = useI18n();

  return (
    <li class="min-w-xl w-full">
      <Card side>
        <AlbumImage images={parseImages(props.task.preview)} size={300} alt={props.task.title} />
        <CardBody>
          <CardTitle component="span">{props.task.title}</CardTitle>
          <CardDescription>
            {formatters.artistsNames(parseSimplifiedArtist(props.task.spotifyArtists))}
          </CardDescription>
          <InfoRowContainer class="pb-5">
            <InfoRowItem
              name={t("task.releaseDate")}
              value={props.task.releaseDate ? formatters.date(props.task.releaseDate) : undefined}
            />
            <InfoRowItem name={t("task.note")} value={props.task.note ?? undefined} />
            <InfoRowItem
              name={t("task.rate")}
              value={props.task.rate !== null ? String(props.task.rate) : undefined}
            />
            <InfoRowItem name={t("task.doneAt")} value={props.task.doneAt ?? undefined} />
          </InfoRowContainer>
          <CardActions>
            <StartTaskPlaybackButton task={props.task} />
            <UpdateTaskDialog task={props.task} />
            <DeleteTaskDialog task={props.task} />
            <TaskDetailsDialog task={props.task} />
          </CardActions>
        </CardBody>
      </Card>
    </li>
  );
};

type DeleteTaskDialogProps = {
  task: TaskResourceItem;
};

const DeleteTaskDialog: Component<DeleteTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const dialogId = createUniqueId();

  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [submitting, setSubmitting] = createOptimistic(false);
  const [issues, setIssues] = createSignal<FormIssues>();

  const deleteTask = action(function* () {
    setIssues(undefined);
    setSubmitting(true);

    try {
      const status = props.task.status as TaskStatus;

      yield parseResponse(
        honoClient.api.tasks[":taskId"].$delete({
          param: { taskId: props.task.id },
        }),
      );

      const tasksColumn = tasksContext.columns[status];
      yield tasksColumn.reload();

      closeDialog(dialogId);
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      setSubmitting(false);
    }
  });

  const onSave = () => {
    void deleteTask();
  };

  return (
    <>
      <DialogTrigger color="warning" size="sm" for={dialogId}>
        <TrashIcon class="size-4" />
        {t("common.delete")}
      </DialogTrigger>
      <AlertDialog
        dialogId={dialogId}
        description={t("task.delete.description")}
        error={issues()?.error}
        title={t("task.delete.title")}
        isLoading={submitting()}
        onSave={onSave}
        submitColor="warning"
        submitLabel={t("common.delete")}
      />
    </>
  );
};

type UpdateTaskDialogProps = {
  task: TaskResourceItem;
};

const UpdateTaskDialog: Component<UpdateTaskDialogProps> = (props) => {
  const { t } = useI18n();

  const formId = createUniqueId();
  const dialogId = createUniqueId();

  const [submitting, setSubmitting] = createOptimistic(false);

  const onSubmitStart = () => {
    setSubmitting(true);
  };

  const onSubmitEnd = () => {
    setSubmitting(false);
  };

  const onSubmitSuccess = () => {
    closeDialog(dialogId);
  };

  return (
    <>
      <DialogTrigger color="secondary" size="sm" for={dialogId}>
        <PencilIcon class="size-4" />
        {t("common.update")}
      </DialogTrigger>
      <Dialog id={dialogId}>
        <DialogBox>
          <DialogTitle>{t("task.update.title")}</DialogTitle>
          <DialogDescription>{t("task.update.description")}</DialogDescription>
          <UpdateTaskForm
            formId={formId}
            pending={submitting()}
            onSubmitStart={onSubmitStart}
            onSubmitEnd={onSubmitEnd}
            onSubmitSuccess={onSubmitSuccess}
            task={props.task}
          />
          <DialogActions>
            <DialogClose />
            <Button
              color="primary"
              disabled={submitting()}
              form={formId}
              isLoading={submitting()}
              type="submit"
            >
              {t("common.update")}
            </Button>
          </DialogActions>
        </DialogBox>
        <DialogBackdrop />
      </Dialog>
    </>
  );
};

type UpdateTaskFormProps = {
  formId: string;
  task: TaskResourceItem;
  pending: boolean;
  onSubmitStart: () => void;
  onSubmitEnd: () => void;
  onSubmitSuccess: () => void;
};

const UpdateTaskForm: Component<UpdateTaskFormProps> = (props) => {
  const honoClient = useHonoClientContext();
  const tasksContext = useTasksContext();

  const [issues, setIssues] = createSignal<FormIssues>();

  const onSubmit = action(function* (event: FormSubmitEvent) {
    event.preventDefault();
    setIssues(undefined);
    props.onSubmitStart();

    try {
      const formData = new FormData(event.currentTarget);
      const parsed = v.safeParse(
        transformFormData(taskFieldsSchema, { numbers: ["rate"] }),
        formData,
      );

      if (!parsed.success) {
        setIssues(parseFormValidationError(parsed.issues));
        return;
      }

      const status = props.task.status as TaskStatus;

      yield parseResponse(
        honoClient.api.tasks[":taskId"].$put({
          param: { taskId: props.task.id },
          json: parsed.output,
        }),
      );

      yield tasksContext.columns[status].reload();

      if (status !== parsed.output.status) {
        yield tasksContext.columns[parsed.output.status].reload();
      }

      props.onSubmitSuccess();
    } catch (error) {
      setIssues(parseFormException(error));
    } finally {
      props.onSubmitEnd();
    }
  });

  return (
    <form onSubmit={onSubmit} id={props.formId}>
      <TaskFields pending={props.pending} initialValues={props.task} issues={issues()} />
    </form>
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
