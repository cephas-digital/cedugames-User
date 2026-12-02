import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { isSignedIn } from "./services/api";
import { BrandLoader } from "./components/Brand";
import PromotionalQuestionGate from "./components/PromotionalQuestionGate";

const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  return isSignedIn() ? children : <Navigate to="/login" replace state={{ returnTo: location }} />;
};

const Background = lazy(() => import("./pages/background"));
const Login = lazy(() => import("./pages/auth/login"));
const Signup = lazy(() => import("./pages/auth/sign-up"));
const VerifyCard = lazy(() => import("./pages/auth/verification"));
const Quiz = lazy(() => import("./components/quiz/quiz"));
const AgeSelection = lazy(() => import("./pages/selection/ageSelection"));
const ProgramSelection = lazy(() => import("./pages/selection/programSelection"));
const PlayerProfiles = lazy(() => import("./pages/selection/playerProfiles"));
const LearnExplorer = lazy(() => import("./pages/selection/learnExplorer"));
const InstitutionLearning = lazy(() => import("./pages/selection/institutionLearning"));
const InstitutionLearningHistory = lazy(() => import("./pages/selection/institutionLearningHistory"));
const JoinInstitution = lazy(() => import("./pages/selection/joinInstitution"));
const LevelSelection = lazy(() => import("./pages/selection/levelSelection"));
const LeaderBoard = lazy(() => import("./pages/games/leaderboard"));
const Shop = lazy(() => import("./pages/games/shop"));
const ResetPassword = lazy(() => import("./pages/auth/resetPassword"));
const Profile = lazy(() => import("./pages/games/profile"));
const LittleExplorer = lazy(() => import("./pages/selection/LittleExploere"));
const Home = lazy(() => import("./pages/games/home"));
const ForgotPassword = lazy(() => import("./pages/auth/forgotPassword"));
const ChangePassword = lazy(() => import("./pages/auth/changePassword"));
const Notifications = lazy(() => import("./pages/games/notification"));
const DailyReward = lazy(() => import("./pages/games/dailyReward"));
const NotFound = lazy(() => import("./pages/notFound"));
const PrivacyPolicy = lazy(() => import("./pages/privacy-policy"));
const AccountDeletion = lazy(() => import("./pages/account-deletion"));
function ServerTimeoutNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showNotice = () => setVisible(true);
    window.addEventListener("cedugames:server-timeout", showNotice);
    return () => window.removeEventListener("cedugames:server-timeout", showNotice);
  }, []);
  if (!visible) return null;
  return (
    <div role="alert" className="fixed inset-x-4 bottom-4 z-[100] mx-auto flex max-w-xl items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-2xl">
      <p className="text-sm font-semibold text-slate-700">The server took too long to respond. Please refresh and try again.</p>
      <button type="button" onClick={() => window.location.reload()} className="shrink-0 rounded-xl bg-purple-600 px-4 py-2 font-black text-white hover:bg-purple-700">Refresh</button>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<BrandLoader fullScreen message="Loading your adventure…" />}>
        <Routes>
          <Route
            path="/"
            element={<Background />}
          />

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/sign-up"
            element={<Signup />}
          />

          <Route
            path="/privacy-policy"
            element={<PrivacyPolicy />}
          />

          <Route
            path="/account-deletion"
            element={<AccountDeletion />}
          />

          <Route
            path="/age-selection"
            element={<ProtectedRoute><ProgramSelection /></ProtectedRoute>}
          />
          <Route path="/profiles" element={<ProtectedRoute><PlayerProfiles /></ProtectedRoute>} />
          <Route path="/age-selection/games" element={<ProtectedRoute><AgeSelection /></ProtectedRoute>} />
          <Route path="/learn" element={<ProtectedRoute><LearnExplorer /></ProtectedRoute>} />
          <Route path="/institutions/:institutionId/learning" element={<ProtectedRoute><InstitutionLearning /></ProtectedRoute>} />
          <Route path="/institutions/:institutionId/learning/history" element={<ProtectedRoute><InstitutionLearningHistory /></ProtectedRoute>} />
          <Route path="/institutions" element={<ProtectedRoute><JoinInstitution /></ProtectedRoute>} />

          <Route
            path="/age-selection/little-explore"
            element={<ProtectedRoute><LittleExplorer /></ProtectedRoute>}
          />

          <Route
            path="/age-selection/little-explore/math"
            element={<ProtectedRoute><Home /></ProtectedRoute>}
          />

          <Route
            path="/age-selection/little-explore/english"
            element={<ProtectedRoute><Home /></ProtectedRoute>}
          />

          <Route
            path="/forgot-password"
            element={<ForgotPassword />}
          />

          <Route
            path="/verification"
            element={<VerifyCard />}
          />

          <Route
            path="/quiz"
            element={<ProtectedRoute><Quiz /></ProtectedRoute>}
          />

          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />

          <Route
            path="/leaderboard"
            element={<ProtectedRoute><LeaderBoard /></ProtectedRoute>}
          />

          <Route
            path="/profile"
            element={<ProtectedRoute><Profile /></ProtectedRoute>}
          />
          <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />

          <Route
            path="/shop"
            element={<ProtectedRoute><Shop /></ProtectedRoute>}
          />

          <Route
            path="/notification"
            element={<ProtectedRoute><Notifications /></ProtectedRoute>}
          />
          <Route path="/levels" element={<ProtectedRoute><LevelSelection /></ProtectedRoute>} />
          <Route path="/play" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/daily-reward" element={<ProtectedRoute><DailyReward /></ProtectedRoute>} />
          <Route path="/airtime" element={<Navigate to="/shop?tab=airtime" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <PromotionalQuestionGate />
      <ServerTimeoutNotice />
    </BrowserRouter>
  );
}

export default App;
