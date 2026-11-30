import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { signUp, signIn, signOut } from "./services/auth";
import { createAgent, getAgents } from "./services/agents";
import type { Agent } from "./services/agents";
import "./App.css";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<any>(null);

  const [isSignup, setIsSignup] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [agents, setAgents] = useState<Agent[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [activeView, setActiveView] = useState<"overview" | "agents">(
    "overview",
  );

  const [agentName, setAgentName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful AI assistant.",
  );
  const [chatEnabled, setChatEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setAgents([]);
      return;
    }

    loadAgents();
  }, [user]);

  async function loadAgents() {
    try {
      setLoadingAgents(true);
      const data = await getAgents();
      setAgents(data);
    } catch (error: any) {
      setMessage(error.message || "Unable to load agents.");
    } finally {
      setLoadingAgents(false);
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      if (isSignup) {
        await signUp(email, password);
        setMessage(
          "Account created. Check your email if confirmation is required.",
        );
      } else {
        await signIn(email, password);
        setMessage("Login successful!");
      }
    } catch (error: any) {
      setMessage(error.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      await createAgent({
        name: agentName,
        description,
        system_prompt: systemPrompt,
        chat_enabled: chatEnabled,
        voice_enabled: voiceEnabled,
      });

      setAgentName("");
      setDescription("");
      setSystemPrompt("You are a helpful AI assistant.");
      setChatEnabled(true);
      setVoiceEnabled(false);
      setShowForm(false);

      await loadAgents();
      setMessage("Agent created successfully.");
    } catch (error: any) {
      setMessage(error.message || "Unable to create agent.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setMessage("");
    } catch (error: any) {
      setMessage(error.message || "Unable to log out.");
    }
  }

  const publishedAgents = agents.filter(
    (agent) => agent.status === "published",
  ).length;

  const draftAgents = agents.filter(
    (agent) => agent.status !== "published",
  ).length;

  const firstName = user?.email?.split("@")[0] || "there";

  if (!user) {
    return (
      <main className="auth-screen">
        <div className="auth-brand">
          <img src="/logo.png" alt="Voxora" className="brand-logo" />
          <span>voxora</span>
        </div>

        <section className="auth-panel">
          <div className="auth-heading">
            <span className="eyebrow">YOUR AI WORKSPACE</span>
            <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
            <p>
              {isSignup
                ? "Create, manage and deploy your own AI agents."
                : "Sign in to continue to your workspace."}
            </p>
          </div>

          <form onSubmit={handleAuth} className="auth-form">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? "new-password" : "current-password"}
              required
            />

            <button className="primary-button auth-submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : isSignup
                  ? "Create account"
                  : "Sign in"}
              <span>→</span>
            </button>
          </form>

          {message && <p className="auth-message">{message}</p>}

          <div className="auth-switch">
            {isSignup ? "Already have an account?" : "New to Voxora?"}
            <button
              type="button"
              onClick={() => {
                setIsSignup(!isSignup);
                setMessage("");
              }}
            >
              {isSignup ? "Sign in" : "Create an account"}
            </button>
          </div>
        </section>

        <p className="auth-footer">Built for knowledge that works.</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/logo.png" alt="Voxora" className="brand-logo" />
          <span>voxora</span>
        </div>

        <div className="sidebar-section">
          <span className="sidebar-label">WORKSPACE</span>

          <button
            className={`nav-item ${activeView === "overview" ? "active" : ""}`}
            onClick={() => setActiveView("overview")}
          >
            <span className="nav-icon">⌂</span>
            Overview
          </button>

          <button
            className={`nav-item ${activeView === "agents" ? "active" : ""}`}
            onClick={() => setActiveView("agents")}
          >
            <span className="nav-icon">◈</span>
            My agents
            <span className="nav-count">{agents.length}</span>
          </button>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar">{user.email?.charAt(0).toUpperCase()}</div>
            <div className="sidebar-user-info">
              <strong>{user.email?.split("@")[0]}</strong>
              <span>Workspace owner</span>
            </div>
          </div>

          <button className="logout-button" onClick={handleLogout}>
            <span>↗</span>
            Sign out
          </button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>
              {activeView === "overview" ? "Overview" : "My agents"}
            </strong>
          </div>

          <div className="topbar-right">
            <span className="connection-indicator">
              <span />
              Workspace active
            </span>
            <div className="avatar topbar-avatar">
              {user.email?.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="page-content">
          {message && (
            <div className="toast-message">
              <span>{message}</span>
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          <div className="page-heading">
            <div>
              <span className="eyebrow">
                {activeView === "overview"
                  ? "WORKSPACE OVERVIEW"
                  : "YOUR WORKSPACE"}
              </span>
              <h1>
                {activeView === "overview"
                  ? `Welcome back, ${firstName}.`
                  : "My agents"}
              </h1>
              <p>
                {activeView === "overview"
                  ? "Manage your AI agents and knowledge sources from one place."
                  : "Create and manage your knowledge-powered AI agents."}
              </p>
            </div>

            <button
              className="primary-button create-button"
              onClick={() => setShowForm(true)}
            >
              <span>＋</span> Create agent
            </button>
          </div>

          {activeView === "overview" && (
            <section className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total agents</span>
                  <span className="stat-icon">◈</span>
                </div>
                <strong>{agents.length.toString().padStart(2, "0")}</strong>
                <span className="stat-caption">Created in your workspace</span>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Published</span>
                  <span className="stat-icon">↗</span>
                </div>
                <strong>{publishedAgents.toString().padStart(2, "0")}</strong>
                <span className="stat-caption">Available to your users</span>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Drafts</span>
                  <span className="stat-icon">◷</span>
                </div>
                <strong>{draftAgents.toString().padStart(2, "0")}</strong>
                <span className="stat-caption">Still being configured</span>
              </div>
            </section>
          )}

          <section className="agents-section">
            <div className="section-heading">
              <div>
                <h2>
                  {activeView === "overview" ? "Your agents" : "All agents"}
                </h2>
                <p>
                  {activeView === "overview"
                    ? "A quick look at the agents in your workspace."
                    : `${agents.length} agent${agents.length === 1 ? "" : "s"} in your workspace.`}
                </p>
              </div>

              {agents.length > 0 && (
                <button
                  className="subtle-button"
                  onClick={() =>
                    setActiveView(
                      activeView === "overview" ? "agents" : "overview",
                    )
                  }
                >
                  {activeView === "overview"
                    ? "View all agents →"
                    : "Back to overview"}
                </button>
              )}
            </div>

            {loadingAgents ? (
              <div className="loading-state">
                <div className="loader" />
                <span>Loading your agents...</span>
              </div>
            ) : agents.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">◈</div>
                <h3>Your workspace starts here</h3>
                <p>
                  Create your first AI agent and connect it to your own
                  knowledge.
                </p>
                <button
                  className="primary-button"
                  onClick={() => setShowForm(true)}
                >
                  ＋ Create your first agent
                </button>
              </div>
            ) : (
              <div className="agent-grid">
                {(activeView === "overview" ? agents.slice(0, 3) : agents).map(
                  (agent) => (
                    <article className="agent-card" key={agent.id}>
                      <div className="agent-card-top">
                        <div className="agent-symbol">◈</div>
                        <span
                          className={`status-pill ${
                            agent.status === "published" ? "published" : "draft"
                          }`}
                        >
                          <span />
                          {agent.status}
                        </span>
                      </div>

                      <h3>{agent.name}</h3>
                      <p className="agent-description">
                        {agent.description || "No description provided."}
                      </p>

                      <div className="agent-card-footer">
                        <div className="agent-modes">
                          {agent.chat_enabled && <span>Chat</span>}
                          {agent.voice_enabled && <span>Voice</span>}
                          {!agent.chat_enabled && !agent.voice_enabled && (
                            <span>No modes enabled</span>
                          )}
                        </div>
                        <span className="agent-date">
                          {new Date(agent.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </article>
                  ),
                )}
              </div>
            )}
          </section>

          <footer className="page-footer">
            <span>Voxora</span>
            <span>AI agents powered by your knowledge.</span>
          </footer>
        </div>
      </section>

      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <section className="agent-modal">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">NEW WORKSPACE AGENT</span>
                <h2>Create an agent</h2>
                <p>
                  Give your agent an identity and define how it should behave.
                </p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateAgent}>
              <label htmlFor="agent-name">Agent name</label>
              <input
                id="agent-name"
                required
                maxLength={100}
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="e.g. HR Policy Assistant"
              />

              <label htmlFor="agent-description">Description</label>
              <textarea
                id="agent-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will this agent help people with?"
                rows={3}
              />

              <label htmlFor="system-prompt">Instructions</label>
              <textarea
                id="system-prompt"
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Describe your agent's role and tone..."
                rows={4}
              />

              <div className="mode-options">
                <label className="mode-option">
                  <input
                    type="checkbox"
                    checked={chatEnabled}
                    onChange={(e) => setChatEnabled(e.target.checked)}
                  />
                  <span>
                    <strong>Chat</strong>
                    <small>Text-based conversations</small>
                  </span>
                </label>

                <label className="mode-option">
                  <input
                    type="checkbox"
                    checked={voiceEnabled}
                    onChange={(e) => setVoiceEnabled(e.target.checked)}
                  />
                  <span>
                    <strong>Voice</strong>
                    <small>Voice-based conversations</small>
                  </span>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={loading || (!chatEnabled && !voiceEnabled)}
                >
                  {loading ? "Creating..." : "Create agent"}
                  <span>→</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default App;
