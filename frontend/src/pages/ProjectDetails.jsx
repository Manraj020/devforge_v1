import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import ProgressBar from "../components/ProgressBar";
import TaskItem from "../components/TaskItem";
import ProjectAssets from "../components/ProjectAssets";
import AnalysisPreview from "../components/project-builder/AnalysisPreview";
import { EmptyState, ErrorMessage, LoadingState } from "../components/Feedback";
import { getErrorMessage, projectApi, taskApi } from "../services/api";

const sections = [
  { id: "overview", label: "Overview", icon: "◫", description: "Project health and key details" },
  { id: "plan", label: "AI Project Plan", icon: "✧", description: "Your saved AI analysis and roadmap" },
  { id: "tasks", label: "Task Manager", icon: "☷", description: "Track work and delivery progress" },
  { id: "ai-workspace", label: "AI Workspace", icon: "✳", description: "Collaborate with your project AI" },
  { id: "files", label: "Code & Files", icon: "⌘", description: "Project assets and source files" },
  { id: "preview", label: "Preview", icon: "▣", description: "Run and preview your application" },
];

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <div className="workspace-section-heading">
      <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {action}
    </div>
  );
}

function Overview({ project, tasks, progress, completedTaskCount, technologies, onNavigate }) {
  const recentTasks = tasks.slice(0, 4);
  return (
    <div className="workspace-section-content">
      <div className="overview-metrics">
        <article className="overview-metric"><span>Completion</span><strong>{progress}%</strong><ProgressBar value={progress} /></article>
        <article className="overview-metric"><span>Tasks completed</span><strong>{completedTaskCount}<small> / {tasks.length}</small></strong><span className="metric-footnote">Across this project</span></article>
        <article className="overview-metric"><span>Project features</span><strong>{(project.features || []).length}</strong><span className="metric-footnote">Selected at creation</span></article>
        <article className="overview-metric"><span>AI project plan</span><strong>{project.analysis ? "Ready" : "Not created"}</strong><span className="metric-footnote">{project.analysis ? "Saved to this project" : "No saved analysis yet"}</span></article>
      </div>

      <div className="overview-two-column">
        <section className="workspace-card overview-progress-card">
          <div className="workspace-card-heading"><div><span className="eyebrow">DELIVERY</span><h3>Project progress</h3></div><span className="workspace-card-icon">↗</span></div>
          <div className="overview-progress-number">{progress}% <span>completed</span></div>
          <ProgressBar value={progress} />
          <p>{completedTaskCount} of {tasks.length} tasks completed. Keep moving through your planned milestones.</p>
          <button className="text-button" onClick={() => onNavigate("tasks")}>Open task manager <span>→</span></button>
        </section>

        <section className="workspace-card">
          <div className="workspace-card-heading"><div><span className="eyebrow">TECHNOLOGY</span><h3>Project stack</h3></div><span className="workspace-card-icon">⌘</span></div>
          <div className="overview-stack">
            {technologies.map((group) => <div key={group.title}><span>{group.title}</span><div>{group.items.length ? group.items.map((item) => <span className="workspace-tag" key={item}>{item}</span>) : <em>Not selected</em>}</div></div>)}
          </div>
          <button className="text-button" onClick={() => onNavigate("plan")}>View full project plan <span>→</span></button>
        </section>
      </div>

      <section className="workspace-card overview-recent-card">
        <div className="workspace-card-heading"><div><span className="eyebrow">PROJECT WORK</span><h3>Recent tasks</h3></div><button className="text-button" onClick={() => onNavigate("tasks")}>View all tasks →</button></div>
        {recentTasks.length ? <div className="overview-task-list">{recentTasks.map((task) => <div className="overview-task-row" key={task._id}><span className={`task-status-dot${task.completed ? " is-done" : ""}`}>{task.completed ? "✓" : ""}</span><span>{task.title}</span><span className="category-pill">{task.category}</span></div>)}</div> : <p className="workspace-empty-copy">Your project tasks will appear here.</p>}
      </section>
    </div>
  );
}

function ProjectTasks({ tasks, taskCategories, completedTaskCount, progress, onToggle }) {
  return (
    <div className="workspace-section-content">
      <div className="task-manager-summary"><div><strong>{completedTaskCount} <span>of {tasks.length}</span></strong><p>tasks completed</p></div><div className="task-manager-progress"><div className="progress-label"><span>Overall progress</span><strong>{progress}%</strong></div><ProgressBar value={progress} /></div></div>
      {tasks.length === 0 ? <EmptyState title="No feature tasks yet" description="Feature tasks are created automatically from the features selected when you create a project." /> : (
        <div className="workspace-card task-manager-card">
          {taskCategories.map((category) => {
            const categoryTasks = tasks.filter((task) => task.category === category);
            if (!categoryTasks.length) return null;
            return <section className="project-task-category" key={category}><div className="project-task-category-heading"><h3>{category}</h3><span>{categoryTasks.filter((task) => task.completed).length}/{categoryTasks.length}</span></div><div className="task-list">{categoryTasks.map((task) => <TaskItem key={task._id} task={task} onToggle={onToggle} />)}</div></section>;
          })}
        </div>
      )}
    </div>
  );
}

function ComingSoon({ icon, title, description, bullets, badge = "IN DEVELOPMENT" }) {
  return (
    <div className="workspace-coming-soon">
      <div className="coming-soon-icon">{icon}</div>
      <span className="eyebrow">{badge}</span>
      <h3>{title}</h3><p>{description}</p>
      <div className="coming-soon-features">{bullets.map((item) => <span key={item}><i>✓</i>{item}</span>)}</div>
    </div>
  );
}

export default function ProjectDetails() {
  const { id, section = "overview" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const activeSection = sections.some((item) => item.id === section) ? section : "overview";
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.message || "");
  const [warning, setWarning] = useState(location.state?.warning || "");

  const loadDetails = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [projectResponse, taskResponse] = await Promise.all([projectApi.get(id), taskApi.listForProject(id)]);
      setProject(projectResponse.data.project); setTasks(taskResponse.data.tasks || []);
    } catch (requestError) { setError(getErrorMessage(requestError, "Could not load this project.")); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { loadDetails(); }, [loadDetails]);

  async function toggleTask(task, completed) {
    setError("");
    try {
      const { data } = await taskApi.update(task._id, { completed });
      setTasks((current) => current.map((item) => item._id === task._id ? data.task : item));
      const refreshed = await projectApi.get(id); setProject(refreshed.data.project);
    } catch (requestError) { setError(getErrorMessage(requestError, "Could not update this task.")); }
  }

  if (loading) return <LoadingState label="Loading project workspace..." />;
  if (error && !project) return <><ErrorMessage>{error}</ErrorMessage><Link className="button button-secondary" to="/projects">Back to projects</Link></>;
  if (!project) return <EmptyState title="Project not found." action={<Link className="button button-secondary" to="/projects">Back to projects</Link>} />;

  const completedTaskCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? Math.round((completedTaskCount / tasks.length) * 100) : 0;
  const technologies = [{ title: "Frontend", items: project.frontend || [] }, { title: "Backend", items: project.backend || [] }, { title: "Database", items: project.database || [] }];
  const active = sections.find((item) => item.id === activeSection);
  const taskCategories = ["Features", "Frontend", "Backend", "Database"];
  const initials = project.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  return (
    <div className="project-workspace">
      <div className="workspace-breadcrumb"><Link to="/projects">Projects</Link><span>/</span><span>{project.name}</span></div>
      {(notice || warning || error) && <div className="workspace-alerts">{notice && <div className="alert alert-success" role="status">{notice}</div>}{warning && <div className="alert alert-warning" role="status">{warning}</div>}<ErrorMessage>{error}</ErrorMessage></div>}

      <div className="project-workspace-layout">
        <aside className="project-sidebar">
          <div className="project-sidebar-identity"><span className="project-sidebar-mark">{initials || "DF"}</span><div><span className="eyebrow">PROJECT WORKSPACE</span><strong title={project.name}>{project.name}</strong></div></div>
          <div className="project-sidebar-label">BUILD</div>
          <nav className="project-section-nav" aria-label="Project sections">
            {sections.map((item) => <NavLink key={item.id} to={`/projects/${id}/${item.id}`} className={({ isActive }) => `project-section-link${(isActive || (item.id === "overview" && location.pathname === `/projects/${id}`)) ? " active" : ""}`}><span className="project-section-icon">{item.icon}</span><span>{item.label}</span>{item.id === "plan" && project.analysis && <i className="project-nav-indicator" />}</NavLink>)}
          </nav>
          <div className="project-sidebar-bottom"><div className="sidebar-progress-copy"><span>Project progress</span><strong>{progress}%</strong></div><ProgressBar value={progress} /><Link to="/projects" className="back-projects-link">← All projects</Link></div>
        </aside>

        <main className="project-workspace-main">
          <header className="project-workspace-header">
            <div><span className="eyebrow">{active?.description}</span><h1>{active?.label}</h1><p>{activeSection === "overview" ? project.description : activeSection === "plan" ? "Your saved project analysis, architecture and implementation roadmap." : activeSection === "tasks" ? "Organize the work and keep your project moving." : active?.description}</p></div>
            <div className="workspace-header-actions"><span className={`status-pill status-${String(project.status || "Draft").toLowerCase().replace(" ", "-")}`}>{project.status || "Draft"}</span><span className="project-type-badge">{project.type}</span></div>
          </header>

          {activeSection === "overview" && <Overview project={project} tasks={tasks} progress={progress} completedTaskCount={completedTaskCount} technologies={technologies} onNavigate={(target) => navigate(`/projects/${id}/${target}`)} />}

          {activeSection === "plan" && <div className="workspace-section-content">{project.analysis ? <><SectionHeading eyebrow="AZURE AI · SAVED ANALYSIS" title="Your project blueprint" description="This plan is saved with your project, so you can return to it whenever you need." /><AnalysisPreview analysis={project.analysis} /></> : <EmptyState title="No AI plan saved yet" description="This project was created without an AI analysis." />}</div>}

          {activeSection === "tasks" && <><SectionHeading eyebrow="DELIVERY TRACKER" title="Task manager" description="Track selected project features from start to completion." /><ProjectTasks tasks={tasks} taskCategories={taskCategories} completedTaskCount={completedTaskCount} progress={progress} onToggle={toggleTask} /></>}

          {activeSection === "ai-workspace" && <ComingSoon icon="✳" title="Your project AI workspace" description="A dedicated place to discuss this project with an AI assistant that understands its requirements, architecture and roadmap." bullets={["Ask questions about your saved project plan", "Refine requirements and architecture", "Get implementation guidance and debugging help"]} />}

          {activeSection === "files" && <div className="workspace-section-content"><SectionHeading eyebrow="PROJECT RESOURCES" title="Code & files" description="Keep project references and assets organized in one place." /><ProjectAssets projectId={id} assets={project.assets || []} onUploaded={(asset) => { setProject((current) => ({ ...current, assets: [...(current.assets || []), asset] })); setNotice("Project asset uploaded successfully."); }} /><div className="workspace-card future-code-card"><span className="eyebrow">SOURCE CODE GENERATION</span><h3>Generated source files will live here</h3><p>Once the code-generation engine is connected, you will be able to browse your generated frontend, backend and configuration files in this workspace.</p><span className="coming-soon">COMING NEXT</span></div></div>}

          {activeSection === "preview" && <ComingSoon icon="▣" title="Live preview is coming" description="This area will host a secure preview of your generated application, without running untrusted code directly on the DevForge server." bullets={["Run generated projects in an isolated environment", "View the running application", "Inspect build and runtime errors"]} />}

          <footer className="workspace-footer"><span>DEVFORGE WORKSPACE</span><span>{project.name} <i>·</i> Changes are saved to your project</span></footer>
        </main>
      </div>
    </div>
  );
}
