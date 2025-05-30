import React, { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Modal, Container, Form, Button, Alert } from 'react-bootstrap';
import { loginUser } from '../services/api';

const Login = ({ show, handleClose }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const response = await loginUser(email, password);
      const { token, role, id, firstName } = response.data; // Получаем firstName
      login(token, role, id, firstName); // Передаем firstName в AuthContext
      setSuccess('Вход выполнен успешно!');

      // Формируем приветственное сообщение
      const roleText = role === 'Realtor' ? 'Риэлтор' : 'Клиент';
      setWelcomeMessage(`Приветствуем, ${firstName}! Вы вошли как ${roleText}.`);
      setShowWelcomeModal(true);

      setTimeout(() => {
        handleClose();
        setSuccess('');
      }, 1000);
    } catch (err) {
      setError(err.response?.data || 'Ошибка входа. Проверьте данные и попробуйте снова.');
    }
  };

  const handleCloseWelcomeModal = () => {
    setShowWelcomeModal(false);
    navigate('/');
  };

  return (
    <>
      <Modal show={show} onHide={handleClose} centered>
        <Modal.Header closeButton>
          <Modal.Title>Вход</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Container>
            {error && <Alert variant="danger">{error}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}
            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3" controlId="email">
                <Form.Label>Email</Form.Label>
                <Form.Control
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3" controlId="password">
                <Form.Label>Пароль</Form.Label>
                <Form.Control
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Form.Group>
              <Button variant="primary" type="submit">
                Войти
              </Button>
            </Form>
          </Container>
        </Modal.Body>
      </Modal>

      <Modal show={showWelcomeModal} onHide={handleCloseWelcomeModal} centered>
        <Modal.Header closeButton>
          <Modal.Title style={{ color: '#28a745' }}>Добро пожаловать!</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p style={{ fontSize: '1.2rem', textAlign: 'center' }}>{welcomeMessage}</p>
        </Modal.Body>
        
      </Modal>
    </>
  );
};

export default Login;