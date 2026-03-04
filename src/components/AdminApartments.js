// src/components/AdminApartments.jsx
import React, { useState, useEffect, useContext } from "react";
import { Container, Button, Alert, Table } from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import axios from "axios";
import { FaHome, FaUsers, FaStar } from "react-icons/fa";

const AdminApartments = () => {
  const { user, logout } = useContext(AuthContext);
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchApartments = async () => {
    if (!user || user.role !== "Admin") {
      setError("Доступно только для администраторов.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get("http://localhost:5000/api/Admin/apartments", {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setApartments(response.data || []);
      setError(null);
    } catch (err) {
      console.error("Error fetching apartments:", err);
      if (err.response?.status === 401) {
        toast.error("Сессия истекла. Пожалуйста, войдите снова.", { position: "top-right" });
        logout();
        setError("Сессия истекла. Пожалуйста, войдите снова.");
      } else {
        setError(err.response?.data?.message || "Не удалось загрузить квартиры.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApartments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user || user.role !== "Admin") {
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для администраторов.</Alert>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container className="my-5">
        <p style={{ textAlign: "center", color: "#666" }}>Загрузка...</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="my-5">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h1 style={{ fontSize: "2rem", fontWeight: "bold", color: "#333" }}>Список квартир</h1>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/admin/realtors">
            <Button style={buttonStyle}>
              <FaUsers className="me-1" /> Риэлторы
            </Button>
          </Link>

          <Link to="/admin/groups">
            <Button style={buttonStyle}>
              <FaUsers className="me-1" /> Группы
            </Button>
          </Link>

          <Link to="/admin/join-requests">
            <Button style={buttonStyle}>
              <FaUsers className="me-1" /> Запросы
            </Button>
          </Link>

          {/* ✅ NEW: отзывы */}
          <Link to="/admin/reviews">
            <Button style={buttonStyle}>
              <FaStar className="me-1" /> Отзывы
            </Button>
          </Link>

          <Link to="/">
            <Button variant="outline-secondary" style={buttonStyle}>
              <FaHome className="me-1" /> На главную
            </Button>
          </Link>
        </div>
      </div>

      {apartments.length > 0 ? (
        <Table striped bordered hover responsive>
          <thead>
            <tr>
              <th>#</th>
              <th>Адрес</th>
              <th>Комнат</th>
              <th>Площадь (м²)</th>
              <th>Цена (₽)</th>
              <th>Статус</th>
              <th>Риэлтор</th>
              <th>Клиент</th>
              <th>Группа риэлторов</th>
            </tr>
          </thead>
          <tbody>
            {apartments.map((apartment, index) => (
              <tr key={apartment.id}>
                <td>{index + 1}</td>
                <td>{apartment.address}</td>
                <td>{apartment.rooms}</td>
                <td>{apartment.area}</td>
                <td>{Number(apartment.price || 0).toLocaleString()}</td>
                <td>{apartment.status?.name || "Неизвестно"}</td>
                <td>
                  {apartment.realtor
                    ? `${apartment.realtor.firstName} ${apartment.realtor.lastName}`
                    : "-"}
                </td>
                <td>
                  {apartment.client
                    ? `${apartment.client.firstName} ${apartment.client.lastName}`
                    : "-"}
                </td>
                <td>{apartment.realtor?.group ? apartment.realtor.group.name : "-"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p style={{ textAlign: "center", color: "#666" }}>Квартир пока нет.</p>
      )}
    </Container>
  );
};

const buttonStyle = {
  borderRadius: "15px",
  padding: "8px 15px",
  fontSize: "0.9rem",
  backgroundColor: "#007bff",
  color: "#fff",
  border: "none",
};

export default AdminApartments;