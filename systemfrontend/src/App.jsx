import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/AuthContext';

import Sidebar from './components/Common/Sidebar';
import Navbar from './components/Common/Navbar';

import Home from './pages/User/Home';
import MoviesPage from './pages/User/MoviesPage';
import MovieDetailPage from './pages/User/MovieDetailPage';
import RegisterPage from './pages/Auth/RegisterPage';
import LoginPage from './pages/Auth/LoginPage';
import Dashboard from './pages/Admin/Dashboard';
import MovieHub from './pages/Admin/MovieHub';
import AdminPage from './pages/Admin/AdminPage';
import ScreeningPage from './pages/Admin/ScreeningPage';
import HallsPage from './pages/Admin/HallsPage';
import BookingPage from './pages/User/BookingPage';
import PricesPage from './pages/User/PricesPage';
import MyBookingsPage from './pages/User/MyBookingsPage';
import ProfilePage from './pages/User/ProfilePage';
import UsersPage from './pages/Admin/UsersPage';
import BookingsPage from './pages/Admin/BookingsPage';
import Footer from './components/Common/Footer';
import PricingPage from './pages/Admin/PricingPage';
import ActiveHoldBar from './components/Common/ActiveHoldBar';
import ReviewsPage from './pages/User/ReviewsPage';
import MyRatingsPage from './pages/User/MyRatingsPage';
import ReviewsAdminPage from './pages/Admin/ReviewsAdminPage';

// --- LAYOUTOK ---
const UserLayout = () => (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans text-left">
        <Navbar />
        <ActiveHoldBar />
        <main className="flex-1">
            <Outlet />
        </main>
        <Footer />
    </div>
);

const RequireAuth = () => {
    const { user } = useAuth();
    const location = useLocation();

    if (!user?.token) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    return <Outlet />;
};

const AdminLayout = () => {
    const { user } = useAuth();

    if (!user?.token) return <Navigate to="/login" replace />;
    if (user.role !== 'Admin') return <Navigate to="/" replace />;

    return (
        <div className="flex min-h-screen bg-white">
            <Sidebar />
            <main className="flex-1 ml-64 p-10 bg-slate-50 min-h-screen overflow-y-auto text-left">
                <Outlet />
            </main>
        </div>
    );
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    {/* 1. USER / PUBLIKUS ÚTVONALAK */}
                    <Route element={<UserLayout />}>
                        <Route path="/" element={<Home />} />
                        <Route path="/filmek" element={<MoviesPage />} />
                        <Route path="/jegyarak" element={<PricesPage />} />
                        <Route path="/film/:id" element={<MovieDetailPage />} />
                        <Route path="/velemenyek" element={<ReviewsPage />} />
                        <Route element={<RequireAuth />}>
                            <Route path="/foglalas/:screeningId" element={<BookingPage />} />
                            <Route path="/foglalasaim" element={<MyBookingsPage />} />
                            <Route path="/profil" element={<ProfilePage />} />
                            <Route path="/ertekeleseim" element={<MyRatingsPage />} />
                        </Route>
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/regisztracio" element={<RegisterPage />} />
                    </Route>

                    {/* 2. ADMIN ÚTVONALAK */}
                    <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<Dashboard />} />
                        <Route path="movies" element={<MovieHub />} />
                        <Route path="movies/list" element={<AdminPage />} />
                        <Route path="screenings" element={<ScreeningPage />} />
                        <Route path="halls" element={<HallsPage />} />
                        <Route path="bookings" element={<BookingsPage />} />
                        <Route path="pricing" element={<PricingPage />} />
                        <Route path="users" element={<UsersPage />} />
                        <Route path="reviews" element={<ReviewsAdminPage />} />
                    </Route>

                    {/* 3. REDIRECT */}
                    <Route path="*" element={<Navigate to="/" />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
}

export default App;