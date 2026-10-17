import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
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

// --- LAYOUTOK ---
const UserLayout = () => (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-left">
        <Navbar />
        <main className="flex-1">
            <Outlet />
        </main>
        <footer className="border-t border-slate-100 bg-white py-8 text-center">
            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">© Mozi</p>
        </footer>
    </div>
);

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
                        <Route path="/film/:id" element={<MovieDetailPage />} />
                        <Route path="/foglalas/:screeningId" element={
                            <div className="p-20 text-center font-black opacity-20 uppercase tracking-widest">
                                Jegyfoglalás fejlesztés alatt
                            </div>
                        } />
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
                        <Route path="bookings" element={<div className="p-10 font-black opacity-20 uppercase tracking-widest">Foglalások kezelése</div>} />
                        <Route path="users" element={<div className="p-10 font-black opacity-20 uppercase tracking-widest">Felhasználók kezelése</div>} />
                    </Route>

                    {/* 3. REDIRECT */}
                    <Route path="*" element={<Navigate to="/" />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
}

export default App;