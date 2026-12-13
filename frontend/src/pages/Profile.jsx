import { useEffect, useState } from "react";
import { FiKey, FiSave, FiUser } from "react-icons/fi";
import api, { getErrorMessage } from "../api/axios";
import { useAuth, useToast } from "../context/hooks";

export default function Profile() {
  const { user, updateProfile, changePassword } = useAuth();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [username, setUsername] = useState(user?.username || "");
  const [email, setEmail] = useState(user?.email || "");
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const res = await api.get("/users/me");
        if (!active) return;
        const data = res.data?.data;
        setProfile(data);
        setUsername(data?.username || "");
        setEmail(data?.email || "");
      } catch (err) {
        if (!active) return;
        setProfileError(getErrorMessage(err, "Failed to load profile"));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError("");
    setSavingProfile(true);

    try {
      const updated = await updateProfile({ username, email });
      setProfile((prev) => ({ ...(prev || {}), ...(updated || {}) }));
      showToast("Profile updated successfully", "success");
    } catch (err) {
      setProfileError(getErrorMessage(err, "Failed to update profile"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError("New password must be different from current password.");
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed successfully", "success");
    } catch (err) {
      setPasswordError(getErrorMessage(err, "Failed to change password"));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="container page-section" style={{ maxWidth: "920px" }}>
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Account Settings</h1>
          <p className="section-subtitle">
            Manage your profile details and account security
            {profile?.createdAt
              ? ` · Member since ${new Date(profile.createdAt).toLocaleDateString()}`
              : ""}
          </p>
        </div>

        {(profile?.role || user?.role) && (
          <span className="role-tag" style={{ fontSize: "0.82rem", padding: "5px 12px" }}>
            {profile?.role || user?.role}
          </span>
        )}
      </div>

      {loading ? (
        <div className="card"><div className="card-body">Loading profile...</div></div>
      ) : (
        <div className="form-grid-2" style={{ alignItems: "start", gap: "22px" }}>
          <form className="card" onSubmit={handleProfileSubmit}>
            <div className="card-body">
              <h2 style={{ margin: "0 0 16px", fontSize: "1.18rem", display: "flex", alignItems: "center", gap: "8px" }}>
                <FiUser />
                Profile Details
              </h2>

              {profileError && <div className="alert alert-error">{profileError}</div>}

              <div className="form-group">
                <label className="form-label" htmlFor="profile-username">Username</label>
                <input
                  id="profile-username"
                  type="text"
                  className="form-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="profile-email">Email</label>
                <input
                  id="profile-email"
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                <FiSave />
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>

          <form className="card" onSubmit={handlePasswordSubmit}>
            <div className="card-body">
              <h2 style={{ margin: "0 0 16px", fontSize: "1.18rem", display: "flex", alignItems: "center", gap: "8px" }}>
                <FiKey />
                Change Password
              </h2>

              {passwordError && <div className="alert alert-error">{passwordError}</div>}

              <div className="form-group">
                <label className="form-label" htmlFor="curr-pass">Current Password</label>
                <input
                  id="curr-pass"
                  type="password"
                  className="form-control"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="new-pass">New Password</label>
                <input
                  id="new-pass"
                  type="password"
                  className="form-control"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="confirm-pass">Confirm New Password</label>
                <input
                  id="confirm-pass"
                  type="password"
                  className="form-control"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                <FiKey />
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
