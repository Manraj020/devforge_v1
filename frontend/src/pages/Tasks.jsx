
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
  const [overdueFilter, setOverdueFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("priority");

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

  // Reset all filters
  function clearFilters() {
    setSearch("");
    setPriorityFilter("All");
    setStatusFilter("All");
    setOverdueFilter("All");
    setSortOrder("priority");
  }

  // Task statistics
  const completedCount = tasks.filter(
    (task) => task.completed
  ).length;

  const pendingCount = tasks.length - completedCount;

  const completionRate = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  const overdueCount = tasks.filter((task) => {
    if (task.completed || !task.dueDate) return false;

    const dueDate = new Date(task.dueDate);
    const today = new Date();

    dueDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    return dueDate < today;
  }).length;

  // Search, filtering and sorting
  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const filtered = tasks.filter((task) => {
      const matchesSearch =
        !query ||
        `${task.title || ""} ${task.projectName || ""}`
          .toLowerCase()
          .includes(query);

      const matchesPriority =
        priorityFilter === "All" ||
        (task.priority || "Medium") === priorityFilter;

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Completed" && task.completed) ||
        (statusFilter === "Pending" && !task.completed);

      let isOverdue = false;

      if (task.dueDate && !task.completed) {
        const dueDate = new Date(task.dueDate);
        dueDate.setHours(0, 0, 0, 0);
        isOverdue = dueDate < today;
      }

      const matchesOverdue =
        overdueFilter === "All" ||
        (overdueFilter === "Overdue" && isOverdue) ||
        (overdueFilter === "Not overdue" && !isOverdue);

      return (
        matchesSearch &&
        matchesPriority &&
        matchesStatus &&
        matchesOverdue
      );
    });

    const priorityOrder = {
      High: 1,
      Medium: 2,
      Low: 3,
    };

    return [...filtered].sort((a, b) => {
      if (sortOrder === "priority") {
        return (
          (priorityOrder[a.priority || "Medium"] || 2) -
          (priorityOrder[b.priority || "Medium"] || 2)
        );
      }

      return (
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
      );
    });
  }, [
    tasks,
    search,
    priorityFilter,
    statusFilter,
    overdueFilter,
    sortOrder,
  ]);

  return (
    <>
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

        <article className="stat-card">
          <div className="stat-card-heading">
            <span>Completion rate</span>
          </div>
          <strong>{loading ? "—" : `${completionRate}%`}</strong>
        </article>

        <article className="stat-card">
          <div className="stat-card-heading">
            <span>Overdue tasks</span>
          </div>
          <strong>{loading ? "—" : overdueCount}</strong>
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
            onChange={(event) => setPriorityFilter(event.target.value)}
            aria-label="Filter by priority"
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={overdueFilter}
            onChange={(event) => setOverdueFilter(event.target.value)}
            aria-label="Filter by due date"
          >
            <option value="All">All due dates</option>
            <option value="Overdue">Overdue only</option>
            <option value="Not overdue">Not overdue</option>
          </select>

          <select
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
            aria-label="Sort tasks"
          >
            <option value="priority">High priority first</option>
            <option value="recent">Newest first</option>
          </select>

          <button
            type="button"
            className="secondary-button"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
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
