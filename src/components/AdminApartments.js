import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Container,
  Row,
  Col,
  Button,
  Alert,
  Badge,
  Spinner,
  Card,
  Form,
  Table,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  FaHome,
  FaUsers,
  FaStar,
  FaSyncAlt,
  FaBuilding,
  FaUserTie,
  FaUser,
  FaEye,
} from "react-icons/fa";
import { toast } from "react-toastify";

import { AuthContext } from "../context/AuthContext";
import { adminGetAllApartments } from "../services/api";

const formatPrice = (value) => {
  const num = Number(value || 0);
  return `${num.toLocaleString()} ₽`;
};

const AdminNav = () => {
  const navBtn = {
    borderRadius: 14,
    fontWeight: 600,
  };

  return (
    <div className="d-flex flex-wrap gap-2">
      <Link to="/admin/realtors" style={{ textDecoration: "none" }}>
        <Button variant="outline-primary" style={navBtn}>
          <FaUsers className="me-2" />
          Риэлторы
        </Button>
      </Link>

      <Link to="/admin/groups" style={{ textDecoration: "none" }}>
        <Button variant="outline-primary" style={navBtn}>
          <FaUsers className="me-2" />
          Группы
        </Button>
      </Link>

      <Link to="/admin/join-requests" style={{ textDecoration: "none" }}>
        <Button variant="outline-primary" style={navBtn}>
          <FaUsers className="me-2" />
          Запросы
        </Button>
      </Link>

      <Link to="/admin/reviews" style={{ textDecoration: "none" }}>
        <Button variant="outline-primary" style={navBtn}>
          <FaStar className="me-2" />
          Отзывы
        </Button>
      </Link>

      <Link to="/" style={{ textDecoration: "none" }}>
        <Button variant="outline-secondary" style={navBtn}>
          <FaHome className="me-2" />
          На главную
        </Button>
      </Link>
    </div>
  );
};

const AdminApartments = () => {
  const { user, logout } = useContext(AuthContext);

  const [apartments, setApartments] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [onlyCompleted, setOnlyCompleted] = useState("all");

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const loadApartments = async () => {
    if (!canUse) return;

    setLoading(true);
    setError("");

    try {
      const res = await adminGetAllApartments();
      const list = res.data?.$values || res.data || [];
      const normalized = Array.isArray(list) ? list : [];
      setApartments(normalized);
    } catch (err) {
      console.error("adminGetAllApartments error:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Войдите снова.");
        logout?.();
        setError("Сессия истекла. Войдите снова.");
      } else {
        setError(
          err?.response?.data?.message ||
            err?.response?.data ||
            err?.message ||
            "Не удалось загрузить квартиры."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canUse) return;
    loadApartments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUse]);

  useEffect(() => {
    let list = [...apartments];

    if (onlyCompleted !== "all") {
      const needCompleted = onlyCompleted === "completed";
      list = list.filter((x) => Boolean(x.isCompleted) === needCompleted);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((a) => {
        const address = String(a.address || "").toLowerCase();
        const realtor = `${a.realtor?.firstName || ""} ${a.realtor?.lastName || ""}`.toLowerCase();
        const client = `${a.client?.firstName || ""} ${a.client?.lastName || ""}`.toLowerCase();
        const group = String(a.realtor?.group?.name || "").toLowerCase();
        return (
          address.includes(q) ||
          realtor.includes(q) ||
          client.includes(q) ||
          group.includes(q) ||
          String(a.id).includes(q)
        );
      });
    }

    setFiltered(list);
  }, [apartments, search, onlyCompleted]);

  if (!canUse) {
    return (
      <Container className="my-5">
        <Alert variant="danger">
          Эта страница доступна только для администраторов.
        </Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <div
        style={{
          background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
          border: "1px solid #e5e7eb",
          borderRadius: 24,
          padding: 24,
          marginBottom: 24,
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
        }}
      >
        <Row className="g-3 align-items-center">
          <Col lg={6}>
            <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: 800, color: "#111827" }}>
              Квартиры
            </h1>
            <div style={{ marginTop: 8, color: "#6b7280" }}>
              Просмотр всех объектов, переход в карточку квартиры и профили связанных пользователей.
            </div>
          </Col>

          <Col lg={6} className="d-flex justify-content-lg-end">
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="outline-secondary"
                onClick={loadApartments}
                disabled={loading}
                style={{ borderRadius: 14, fontWeight: 600 }}
              >
                <FaSyncAlt className="me-2" />
                Обновить
              </Button>
              <AdminNav />
            </div>
          </Col>
        </Row>
      </div>

      <Card
        style={{
          borderRadius: 20,
          border: "1px solid #e5e7eb",
          boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
          marginBottom: 20,
        }}
      >
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col md={6} lg={5}>
              <Form.Label style={{ fontWeight: 700 }}>Поиск</Form.Label>
              <Form.Control
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Адрес, ID, риэлтор, клиент, группа..."
                style={{ borderRadius: 14 }}
              />
            </Col>

            <Col md={4} lg={3}>
              <Form.Label style={{ fontWeight: 700 }}>Фильтр</Form.Label>
              <Form.Select
                value={onlyCompleted}
                onChange={(e) => setOnlyCompleted(e.target.value)}
                style={{ borderRadius: 14 }}
              >
                <option value="all">Все квартиры</option>
                <option value="active">Только активные</option>
                <option value="completed">Только завершённые</option>
              </Form.Select>
            </Col>

            <Col md={2} lg={4}>
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e5e7eb",
                  borderRadius: 14,
                  padding: "10px 14px",
                  fontWeight: 700,
                  color: "#374151",
                }}
              >
                Найдено: {filtered.length}
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {loading && (
        <div
          className="d-flex align-items-center gap-2"
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 16,
            padding: 16,
            color: "#6b7280",
          }}
        >
          <Spinner size="sm" />
          Загрузка квартир...
        </div>
      )}

      {error && (
        <Alert variant="danger" style={{ borderRadius: 16 }}>
          {error}
        </Alert>
      )}

      {!loading && !error && (
        <>
          {filtered.length === 0 ? (
            <Alert
              variant="light"
              style={{
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background: "#fff",
              }}
            >
              Квартир пока нет.
            </Alert>
          ) : (
            <Card
              style={{
                borderRadius: 20,
                border: "1px solid #e5e7eb",
                overflow: "hidden",
                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
              }}
            >
              <div className="table-responsive">
                <Table hover className="mb-0 align-middle">
                  <thead style={{ background: "#f8fafc" }}>
                    <tr>
                      <th>ID</th>
                      <th>Адрес</th>
                      <th>Комнат</th>
                      <th>Площадь</th>
                      <th>Цена</th>
                      <th>Статус</th>
                      <th>Риэлтор</th>
                      <th>Клиент</th>
                      <th>Группа</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((apartment) => (
                      <tr key={apartment.id}>
                        <td style={{ fontWeight: 700 }}>{apartment.id}</td>
                        <td>{apartment.address || "—"}</td>
                        <td>{apartment.rooms ?? "—"}</td>
                        <td>{apartment.area ?? "—"} м²</td>
                        <td>{formatPrice(apartment.price)}</td>
                        <td>
                          <div className="d-flex flex-column gap-1">
                            <Badge bg={apartment.isCompleted ? "secondary" : "success"} pill>
                              {apartment.isCompleted ? "Завершена" : "Активна"}
                            </Badge>
                            <span style={{ fontSize: 13, color: "#6b7280" }}>
                              {apartment.status?.name || "Неизвестно"}
                            </span>
                          </div>
                        </td>
                        <td>
                          {apartment.realtor ? (
                            <div className="d-flex flex-column gap-1">
                              <span>
                                {apartment.realtor.firstName} {apartment.realtor.lastName}
                              </span>
                              <Link
                                to={`/public/realtor/${apartment.realtor.id}`}
                                style={{ textDecoration: "none", fontWeight: 600 }}
                              >
                                Профиль →
                              </Link>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          {apartment.client ? (
                            <div className="d-flex flex-column gap-1">
                              <span>
                                {apartment.client.firstName} {apartment.client.lastName}
                              </span>
                              <Link
                                to={`/public/client/${apartment.client.id}`}
                                style={{ textDecoration: "none", fontWeight: 600 }}
                              >
                                Профиль →
                              </Link>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>{apartment.realtor?.group?.name || "—"}</td>
                        <td>
                          <Link
                            to={`/apartments/${apartment.id}`}
                            style={{ textDecoration: "none" }}
                          >
                            <Button
                              variant="outline-dark"
                              size="sm"
                              style={{ borderRadius: 12, fontWeight: 600 }}
                            >
                              <FaEye className="me-2" />
                              Открыть
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Card>
          )}
        </>
      )}
    </Container>
  );
};

export default AdminApartments;