
import { useEffect, useMemo, useState } from "react";
import TaskItem from "../components/TaskItem";
import {
  EmptyState,
  ErrorMessage,
  LoadingState,
} from "../components/Feedback";
import { getErrorMessage, projectApi, taskApi } from "../services/api";

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  async function loadTasks() {
    setLoading(true);
    setError("");

    try {
      const { data } = await projectApi.list();
      const projects = data.projects || [];

      const taskGroups = await Promise.all(
        projects.map(async (project) => {
          const response = await taskApi.listForProject(project._id);

          return (response.data.tasks || []).map((task) => ({
            ...task,
            projectName: project.name,
            projectId: project._id,
          }));
        })
      );

      setTasks(taskGroups.flat());
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Could not load your tasks.")
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  async function toggleTask(task, completed) {
    setError("");

    try {
      const { data } = await taskApi.update(task._id, { completed });

      setTasks((current) =>
        current.map((item) =>
          item._id === task._id
            ? { ...item, ...data.task }
            : item
        )
      );
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Could not update this task.")
      );
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;

    setError("");

    try {
      await taskApi.remove(task._id);

      setTasks((current) =>
        current.filter((item) => item._id !== task._id)
      );
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Could not delete this task.")
      );
    }
  }

  // Task statistics
  const completedCount = tasks.filter(
    (task) => task.completed
  ).length;

  const pendingCount = tasks.length - completedCount;

  // Search and filtering
  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesSearch =
        !query ||
        `${task.title || ""} ${task.projectName || ""}`
          .toLowerCase()
          .includes(query);

      const matchesPriority =
        priorityFilter === "All" ||
        task.priority === priorityFilter;

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Completed" && task.completed) ||
        (statusFilter === "Pending" && !task.completed);

      return matchesSearch && matchesPriority && matchesStatus;
    });
  }, [tasks, search, priorityFilter, statusFilter]);

  return (
    <>
      {/* Page Heading */}
      <section className="page-heading-row">
        <div>
          <p className="eyebrow">YOUR WORK QUEUE</p>
          <h1>Tasks</h1>
          <p className="page-subtitle">
            The next steps across all your projects.
          </p>
        </div>

        {!loading && (
          <span className="task-summary">
            {completedCount} of {tasks.length} completed
          </span>
        )}
      </section>

      <ErrorMessage>{error}</ErrorMessage>

      {/* Task Statistics */}
      <section className="stats-grid">
        <article className="stat-card">
          <div className="stat-card-heading">
            <span>Total tasks</span>
          </div>
          <strong>{loading ? "—" : tasks.length}</strong>
        </article>

        <article className="stat-card">
          <div className="stat-card-heading">
            <span>Completed</span>
          </div>
          <strong>{loading ? "—" : completedCount}</strong>
        </article>

        <article className="stat-card">
          <div className="stat-card-heading">
            <span>Pending</span>
          </div>
          <strong>{loading ? "—" : pendingCount}</strong>
        </article>
      </section>

      {/* Task List */}
      <section className="panel global-tasks-panel">
        <div className="section-heading section-heading-tight">
          <div>
            <p className="eyebrow">ALL PROJECTS</p>
            <h2>Task list</h2>
          </div>

          <span className="muted-text">
            {filteredTasks.length} tasks
          </span>
        </div>

        {/* Search and Filters */}
        <div className="filter-bar">
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search tasks or projects..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search tasks"
            />
          </label>

          <select
            value={priorityFilter}
            onChange={(event) =>
              setPriorityFilter(event.target.value)
            }
            aria-label="Filter by priority"
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            aria-label="Filter by status"
          >
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        {loading ? (
          <LoadingState label="Loading tasks..." />
        ) : tasks.length === 0 ? (
          <EmptyState
            title="No tasks yet."
            description="Create a project and add tasks to see your work here."
          />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No matching tasks."
            description="Try changing your search or filters."
          />
        ) : (
          <div className="task-list">
            {filteredTasks.map((task) => (
              <TaskItem
                key={task._id}
                task={task}
                projectName={task.projectName}
                projectId={task.projectId}
                onToggle={toggleTask}
                onDelete={deleteTask}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
```