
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
  const [agentName, setAgentName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful AI assistant."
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

  async function handleAuth() {
    try {
      setLoading(true);
      setMessage("");

      if (isSignup) {
        await signUp(email, password);
        setMessage("Account created. Check your email if confirmation is required.");
      } else {
        await signIn(email, password);
        setMessage("Login successful!");
      }
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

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
      setMessage(error.message);
    } finally {
      setLoadingAgents(false);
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

      setMessage("Agent created successfully!");
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      setMessage("Logged out successfully.");
    } catch (error: any) {
      setMessage(error.message);
    }
  }

  if (!user) {
    return (
      <main className="auth-container">
        <div className="auth-card">
          <h1>Voxora</h1>
          <p>AI Agents. Your Knowledge. Everywhere.</p>

          <h2>{isSignup ? "Create account" : "Welcome back"}</h2>

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button onClick={handleAuth} disabled={loading}>
            {loading ? "Please wait..." : isSignup ? "Sign up" : "Login"}
          </button>

          <p>{message}</p>

          <button
            className="text-button"
            onClick={() => setIsSignup(!isSignup)}
          >
            {isSignup
              ? "Already have an account? Login"
              : "New to Voxora? Sign up"}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <h1>Voxora</h1>

        <div className="user-section">
          <span>{user.email}</span>
          <button onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-heading">
          <div>
            <h2>Your AI Agents</h2>
            <p>Create and manage your knowledge-powered agents.</p>
          </div>

          <button onClick={() => setShowForm(!showForm)}>
            {showForm ? "Cancel" : "+ Create Agent"}
          </button>
        </div>

        {message && <p className="message">{message}</p>}

        {showForm && (
          <form className="agent-form" onSubmit={handleCreateAgent}>
            <h3>Create a new agent</h3>

            <label>Agent name</label>
            <input
              required
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="e.g. HR Policy Assistant"
            />

            <label>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What will this agent help with?"
            />

            <label>System prompt</label>
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
            />

            <label className="toggle">
              <input
                type="checkbox"
                checked={chatEnabled}
                onChange={(e) => setChatEnabled(e.target.checked)}
              />
              Enable chat
            </label>

            <label className="toggle">
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
              />
              Enable voice
            </label>

            <button type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create Agent"}
            </button>
          </form>
        )}

        {loadingAgents ? (
          <p>Loading your agents...</p>
        ) : agents.length === 0 ? (
          <div className="empty-state">
            <h3>No agents yet</h3>
            <p>Create your first AI agent to get started.</p>
          </div>
        ) : (
          <div className="agent-grid">
            {agents.map((agent) => (
              <div className="agent-card" key={agent.id}>
                <div className="agent-card-heading">
                  <h3>{agent.name}</h3>
                  <span className="status">{agent.status}</span>
                </div>

                <p>{agent.description || "No description provided."}</p>

                <div className="agent-modes">
                  {agent.chat_enabled && <span>Chat</span>}
                  {agent.voice_enabled && <span>Voice</span>}
                </div>

                <small>
                  Created:{" "}
                  {new Date(agent.created_at).toLocaleDateString()}
                </small>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
