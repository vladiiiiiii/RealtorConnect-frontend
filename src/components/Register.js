import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Modal, Container, Form, Button, Alert } from 'react-bootstrap';
import RoleSelection from './RoleSelection';
import { registerUser, loginUser } from '../services/api';

const Register = ({ show, handleClose }) => {
  const [role, setRole] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState(''); // Новое состояние
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState(''); // Новое состояние для ошибки
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { login } = useContext(AuthContext);

  const handleRoleSelect = (selectedRole) => {
    setRole(selectedRole);
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!role) {
      setError('Пожалуйста, выберите роль');
      return;
    }

    if (password !== confirmPassword) {
      setPasswordError('Пароли не совпадают');
      return;
    }

    const userData = {
      firstName,
      lastName,
      email,
      phone,
      password,
    };

    try {
      // Выполняем регистрацию
      const registerResponse = await registerUser(userData, role);
      console.log('Registration response:', registerResponse.data); // Для отладки

      // После успешной регистрации выполняем вход
      const loginResponse = await loginUser(email, password);
      const { token, role: userRole, id } = loginResponse.data; // Убедитесь, что сервер возвращает id
      login(token, userRole, id); // Передаем token, role и id в AuthContext

      setSuccess('Регистрация выполнена успешно!');
      setTimeout(() => {
        handleClose();
      }, 2000);
    } catch (err) {
      setError(err.response?.data || 'Ошибка регистрации. Проверьте данные и попробуйте снова.');
      console.error('Registration error:', err.response?.data);
    }
  };

  const handleModalClose = () => {
    // Сбрасываем все состояния при закрытии модального окна
    setRole(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setPasswordError('');
    setError('');
    setSuccess('');
    handleClose(); // Закрываем модальное окно
  };

  return (
    <Modal show={show} onHide={handleModalClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>
          {role ? `Регистрация (${role === 'Realtor' ? 'Риэлтор' : 'Клиент'})` : 'Выбор роли'}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {!role ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
            }}
          >
            <RoleSelection onRoleSelect={handleRoleSelect} />
          </div>
        ) : (
          <Container>
            {error && <Alert variant="danger">{error}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}
            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3" controlId="firstName">
                <Form.Label>Имя</Form.Label>
                <Form.Control
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="lastName">
                <Form.Label>Фамилия</Form.Label>
                <Form.Control
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="email">
                <Form.Label>Email</Form.Label>
                <Form.Control
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="phone">
                <Form.Label>Телефон</Form.Label>
                <Form.Control
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="password">
                <Form.Label>Пароль</Form.Label>
                <div style={{ position: 'relative' }}>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <Button
                    variant="link"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      padding: 0,
                      fontSize: '16px',
                    }}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </Button>
                </div>
              </Form.Group>
              <Form.Group className="mb-3 password-group" controlId="confirmPassword">
                <Form.Label>Подтвердите пароль</Form.Label>
                <div style={{ position: 'relative' }}>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <Button
                    variant="link"
                    onClick={() => setShowPassword(!showPassword)}
                    className="password-toggle"
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </Button>
                </div>
              </Form.Group>
              {passwordError && <Alert variant="danger">{passwordError}</Alert>}

              <Button className="btn-purple" type="submit">
                Зарегистрироваться
              </Button>
              <Button
                variant="link"
                onClick={() => setRole(null)}
                className="ms-2"
              >
                Сменить роль
              </Button>
            </Form>
          </Container>
        )}
      </Modal.Body>
      <style jsx>{`
        .register-modal .modal-dialog {
          max-width: 90%;
          width: 500px;
        }

        .register-container {
          padding: 1rem;
        }

        .role-selection-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          padding: 1rem;
        }

        .register-form {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .password-group {
          position: relative;
        }

        .password-toggle {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          padding: 0;
          font-size: 16px;
        }

        .button-group {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          justify-content: center;
        }

        .btn-purple {
          background-color: #6f42c1;
          border-color: #6f42c1;
          width: 100%;
          max-width: 250px;
        }

        .btn-purple:hover {
          background-color: #5a32a3;
          border-color: #5a32a3;
        }

        .change-role-btn {
          font-size: 0.9rem;
          color: #6f42c1;
          text-decoration: none;
        }

        .change-role-btn:hover {
          color: #5a32a3;
          text-decoration: underline;
        }

        @media (max-width: 576px) {
          .register-modal .modal-dialog {
            width: 95%;
            margin: 1rem auto;
          }

          .register-container {
            padding: 0.5rem;
          }

          .modal-title {
            font-size: 1.25rem;
          }

          .register-form {
            gap: 0.75rem;
          }

          .form-label {
            font-size: 0.9rem;
          }

          .form-control {
            font-size: 0.9rem;
            padding: 0.5rem;
          }

          .password-toggle {
            font-size: 14px;
            right: 8px;
          }

          .btn-purple {
            font-size: 0.9rem;
            padding: 0.5rem;
            max-width: 200px;
          }

          .change-role-btn {
            font-size: 0.8rem;
          }
        }

        @media (min-width: 577px) and (max-width: 768px) {
          .register-modal .modal-dialog {
            width: 80%;
          }

          .register-container {
            padding: 0.75rem;
          }

          .modal-title {
            font-size: 1.5rem;
          }

          .btn-purple {
            max-width: 220px;
          }
        }

        @media (min-width: 769px) {
          .modal-title {
            font-size: 1.75rem;
          }

          .btn-purple {
            max-width: 250px;
          }
        }
      `}</style>
    </Modal>
  );
};

export default Register;