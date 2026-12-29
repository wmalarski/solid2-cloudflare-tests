import { m } from "~/paraglide/messages.js";
import { STATUS_IN_PROGRESS, STATUS_NEW, STATUS_REVIEWED } from "./constansts";
import type { TaskStatus } from "../../contract";

export const useStatusTranslations = () => {
  return (status: TaskStatus) => {
    switch (status) {
      case STATUS_NEW:
        return m.task_status_new();
      case STATUS_IN_PROGRESS:
        return m.task_status_in_progress();
      case STATUS_REVIEWED:
        return m.task_status_reviewed();
    }
  };
};
