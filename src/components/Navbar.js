import React, { useContext } from 'react';
import { Navbar as BootstrapNavbar, Nav, Button } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom'; // Импортируем Link и useNavigate
import { AuthContext } from '../context/AuthContext';
import logo from '../assets/logo-main.svg'; // Импортируем изображение логотипа

const Navbar = ({ onLoginClick, onRegisterClick }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate(); // Для перенаправления после выхода

  // Обработчик выхода с перенаправлением на главную страницу
  const handleLogout = () => {
    logout();
    navigate('/'); // Перенаправляем на главную страницу после выхода
  };

  return (
    <BootstrapNavbar expand="lg"  className="px-3">
      <BootstrapNavbar.Brand as={Link} to="/">
        <img
          src={logo}
          alt="Realtor Connect Logo"
          className="navbar-logo"
        />
      </BootstrapNavbar.Brand>
      <BootstrapNavbar.Toggle aria-controls="basic-navbar-nav" />
      <BootstrapNavbar.Collapse id="basic-navbar-nav">
        <Nav className="ms-auto nav-buttons">
          {user ? (
            <Button variant="danger" onClick={handleLogout}>
              Выход
            </Button>
          ) : (
            <>
              <Button variant="primary" onClick={onLoginClick} className="me-2">
                Вход
              </Button>
              <Button variant="primary" onClick={onRegisterClick}>
                Регистрация
              </Button>
            </>
          )}
        </Nav>
      </BootstrapNavbar.Collapse>

      {/* Добавляем встроенные стили */}
      <style jsx>{`
        .navbar-logo {
          width: 173px;
          height: 148px;
          cursor: pointer;
          transition: transform 0.2s ease;
        }

        .navbar-logo:hover {
          transform: scale(1.05);
        }

        .nav-buttons .btn {
          margin-left: 10px;
        }

        /* Адаптивность для мобильных устройств */
        @media (max-width: 768px) {
          .navbar-logo {
            width: 120px;
            height: 102px;
          }

          .nav-buttons .btn {
            margin: 5px 0;
            width: 100%;
            text-align: center;
          }
        }

        @media (max-width: 576px) {
          .navbar-logo {
            width: 100px;
            height: 85px;
          }
        }
      `}</style>
    </BootstrapNavbar>
  );
};

export default Navbar;