import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ChatProvider } from "./context/ChatContext";

import Navbar from "./components/Navbar";
import Home from "./components/Home";
import Login from "./components/Login";
import Register from "./components/Register";
import Apartments from "./components/Apartments";
import Profile from "./components/Profile";
import MyApartments from "./components/MyApartments";
import Favorites from "./components/Favorites";
import ViewedApartments from "./components/ViewedApartments";
import ApartmentDetails from "./components/ApartmentDetails";
import ChatSidebar from "./components/ChatSideBar";
import MyClients from "./components/MyClients";

import AdminLogin from "./components/AdminLogin";
import AdminRealtors from "./components/AdminRealtors";
import AdminGroups from "./components/AdminGroups";
import AdminJoinRequests from "./components/AdminJoinRequests";
import AdminApartments from "./components/AdminApartments";
import AdminReviews from "./components/AdminReviews";

import RealtorGroups from "./components/RealtorGroups";
import RealtorGroupApartments from "./components/RealtorGroupApartments";

import PublicProfile from "./components/PublicProfile";

import "./App.css";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const Filters = () => (
  <div className="container my-5">
    <h1>Фильтры</h1>
    <p>Страница фильтров в разработке...</p>
  </div>
);

const Settings = () => (
  <div className="container my-5">
    <h1>Настройки</h1>
    <p>Страница настроек в разработке...</p>
  </div>
);

const AddApartment = () => (
  <div className="container my-5">
    <h1>Добавить квартиру</h1>
    <p>Страница добавления квартиры в разработке...</p>
  </div>
);

const EditApartment = () => (
  <div className="container my-5">
    <h1>Изменить квартиру</h1>
    <p>Страница изменения квартиры в разработке...</p>
  </div>
);

function App() {
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);

  const handleLoginOpen = () => setShowLogin(true);
  const handleLoginClose = () => setShowLogin(false);

  const handleRegisterOpen = () => setShowRegister(true);
  const handleRegisterClose = () => setShowRegister(false);

  return (
    <AuthProvider>
      <ChatProvider>
        <Router>
          <Navbar
            onLoginClick={handleLoginOpen}
            onRegisterClick={handleRegisterOpen}
          />

          <Routes>
            {/* HOME */}
            <Route path="/" element={<Home />} />

            {/* AUTH / ADMIN */}
            <Route path="/admin-login" element={<AdminLogin />} />

            {/* APARTMENTS */}
            <Route path="/apartments" element={<Apartments />} />
            <Route path="/apartments/:id" element={<ApartmentDetails />} />
            <Route path="/add-apartment" element={<AddApartment />} />
            <Route path="/edit-apartment" element={<EditApartment />} />
            <Route path="/my-apartments" element={<MyApartments />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/viewed-apartments" element={<ViewedApartments />} />

            {/* PROFILE */}
            <Route path="/profile" element={<Profile />} />

            {/* PUBLIC PROFILE */}
            <Route path="/public/:type/:id" element={<PublicProfile />} />

            {/* CLIENTS */}
            <Route path="/my-clients" element={<MyClients />} />

            {/* OTHER */}
            <Route path="/filters" element={<Filters />} />
            <Route path="/settings" element={<Settings />} />

            {/* ADMIN PAGES */}
            <Route path="/admin/realtors" element={<AdminRealtors />} />
            <Route path="/admin/groups" element={<AdminGroups />} />
            <Route path="/admin/join-requests" element={<AdminJoinRequests />} />
            <Route path="/admin/apartments" element={<AdminApartments />} />
            <Route path="/admin/reviews" element={<AdminReviews />} />

            {/* REALTOR PAGES */}
            <Route path="/realtor/groups" element={<RealtorGroups />} />
            <Route
              path="/realtor/group-apartments"
              element={<RealtorGroupApartments />}
            />
          </Routes>

          <Login show={showLogin} handleClose={handleLoginClose} />
          <Register show={showRegister} handleClose={handleRegisterClose} />

          <ChatSidebar />

          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            closeOnClick
            pauseOnHover
          />
        </Router>
      </ChatProvider>
    </AuthProvider>
  );
}

export default App;