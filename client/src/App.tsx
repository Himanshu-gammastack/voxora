import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import { signUp, signIn, signOut } from "./services/auth";
import { getAccessToken } from "./services/auth";

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<any>(null);
  const [isSignup, setIsSignup] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

async function testBackendAuth() {
  try {
    const token = await getAccessToken();

    if (!token) {
      throw new Error("No access token found");
    }

    const response = await fetch(
      `${import.meta.env.VITE_API_URL}/auth/test`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Authentication failed");
    }

    console.log(data);
    alert("Backend authentication successful!");
  } catch (error) {
    console.error(error);
    alert("Authentication failed. Check console.");
  }
}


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
        setMessage(
          "Account created. Check your email if confirmation is required.",
        );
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

  async function handleLogout() {
    await signOut();
    setMessage("Logged out successfully.");
  }

  if (user) {
    return (
      <div>
        <h1>Welcome to Voxora</h1>
        <p>Logged in as: {user.email}</p>
        <button onClick={handleLogout}>Logout</button>
        <button onClick={testBackendAuth}>Test Backend Authentication</button>
      </div>
    );
  }

  return (
    <div>
      <h1>Voxora</h1>
      <h2>{isSignup ? "Create account" : "Login"}</h2>

      <input
        type="email"
        placeholder="Email"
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

      <button onClick={() => setIsSignup(!isSignup)}>
        {isSignup ? "Already have an account? Login" : "New to Voxora? Sign up"}
      </button>
    </div>
  );
}

export default App;
