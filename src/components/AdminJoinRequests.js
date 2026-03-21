import React, { useContext, useEffect, useMemo, useState, useCallback } from "react";
import {
  Container,
  Button,
  Table,
  Alert,
  Card,
  Row,
  Col,
  Spinner,
  Badge,
} from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FaHome,
  FaCheck,
  FaTimes,
  FaUsers,
  FaStar,
  FaSyncAlt,
  FaEye,
  FaLayerGroup,
} from "react-icons/fa";

import {
  adminApproveJoinRequest,
  adminGetJoinRequests,
  adminRejectJoinRequest,
} from "../services/api";

const AdminNav = () => {
  const navBtn = { borderRadius: 14, fontWeight: 600 };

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
          <FaLayerGroup className="me-2" />
          Группы
        </Button>
      </Link>

      <Link to="/admin/apartments" style={{ textDecoration: "none" }}>
        <Button variant="outline-primary" style={navBtn}>
          Квартиры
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

const getStatusVariant = (value) => {
  const v = String(value || "").toLowerCase();
  if (v === "approved") return "success";
  if (v === "rejected") return "danger";
  return "warning";
};

const getStatusLabel = (value) => {
  const v = String(value || "").toLowerCase();
  if (v === "approved") return "Подтверждён";
  if (v === "rejected") return "Отклонён";
  return "На рассмотрении";
};

const AdminJoinRequests = () => {
  const { user, logout } = useContext(AuthContext);

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [actingId, setActingId] = useState(null);

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const getErrorMessage = (err, fallback) => {
    if (typeof err?.response?.data === "string") return err.response.data;
    return err?.response?.data?.message || err?.message || fallback;
  };

  const loadRequests = useCallback(async () => {
    if (!canUse) return;

    setLoading(true);
    setPageError("");

    try {
      const res = await adminGetJoinRequests();
      const list = res.data?.$values || res.data || [];
      setRequests(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("adminGetJoinRequests error:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Войдите снова.");
        logout?.();
        setPageError("Сессия истекла. Войдите снова.");
      } else {
        setPageError(getErrorMessage(err, "Не удалось загрузить запросы."));
      }
    } finally {
      setLoading(false);
    }
  }, [canUse, logout]);

  useEffect(() => {
    if (!canUse) return;
    loadRequests();
  }, [canUse, loadRequests]);

  const approveRequest = async (requestId) => {
    setActingId(requestId);

    try {
      await adminApproveJoinRequest(requestId);
      toast.success("Запрос подтверждён.");
      await loadRequests();
    } catch (err) {
      console.error("approve request error:", err);
      toast.error(getErrorMessage(err, "Ошибка при подтверждении запроса."));
    } finally {
      setActingId(null);
    }
  };

  const rejectRequest = async (requestId) => {
    setActingId(requestId);

    try {
      await adminRejectJoinRequest(requestId);
      toast.success("Запрос отклонён.");
      await loadRequests();
    } catch (err) {
      console.error("reject request error:", err);
      toast.error(getErrorMessage(err, "Ошибка при отклонении запроса."));
    } finally {
      setActingId(null);
    }
  };

  if (!canUse) {
    return (
      <Container className="my-5">
        <Alert variant="danger" style={{ borderRadius: 16 }}>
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
              Запросы на вступление
            </h1>
            <div style={{ marginTop: 8, color: "#6b7280" }}>
              Просмотр заявок риэлторов на вступление в группы и быстрая модерация.
            </div>
          </Col>

          <Col lg={6} className="d-flex justify-content-lg-end">
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="outline-secondary"
                onClick={loadRequests}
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
          Загрузка запросов...
        </div>
      )}

      {!loading && pageError && (
        <Alert variant="danger" style={{ borderRadius: 16 }}>
          {pageError}
        </Alert>
      )}

      {!loading && !pageError && (
        <>
          {requests.length === 0 ? (
            <Alert
              variant="light"
              style={{
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background: "#fff",
              }}
            >
              Запросов на вступление пока нет.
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
                      <th>Риэлтор</th>
                      <th>Группа</th>
                      <th>Статус</th>
                      <th>Переходы</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => {
                      const pending = String(request.status || "").toLowerCase() === "pending";
                      const working = actingId === request.id;

                      return (
                        <tr key={request.id}>
                          <td style={{ fontWeight: 700 }}>{request.id}</td>

                          <td>
                            {request.realtor ? (
                              <div className="d-flex flex-column gap-1">
                                <span style={{ fontWeight: 600 }}>
                                  {request.realtor.firstName} {request.realtor.lastName}
                                </span>
                                <span style={{ fontSize: 13, color: "#6b7280" }}>
                                  {request.realtor.email || "—"}
                                </span>
                              </div>
                            ) : (
                              "Неизвестно"
                            )}
                          </td>

                          <td>
                            <Badge bg="info" pill>
                              {request.group?.name || "Неизвестно"}
                            </Badge>
                          </td>

                          <td>
                            <Badge bg={getStatusVariant(request.status)} pill>
                              {getStatusLabel(request.status)}
                            </Badge>
                          </td>

                          <td>
                            {request.realtor ? (
                              <Link
                                to={`/public/realtor/${request.realtor.id}`}
                                style={{ textDecoration: "none", fontWeight: 600 }}
                              >
                                <FaEye className="me-2" />
                                Профиль
                              </Link>
                            ) : (
                              "—"
                            )}
                          </td>

                          <td>
                            {pending ? (
                              <div className="d-flex flex-wrap gap-2">
                                <Button
                                  variant="success"
                                  size="sm"
                                  disabled={working}
                                  onClick={() => approveRequest(request.id)}
                                  style={{ borderRadius: 12, fontWeight: 600 }}
                                >
                                  <FaCheck className="me-2" />
                                  {working ? "Обработка..." : "Подтвердить"}
                                </Button>

                                <Button
                                  variant="outline-danger"
                                  size="sm"
                                  disabled={working}
                                  onClick={() => rejectRequest(request.id)}
                                  style={{ borderRadius: 12, fontWeight: 600 }}
                                >
                                  <FaTimes className="me-2" />
                                  Отклонить
                                </Button>
                              </div>
                            ) : (
                              <span style={{ color: "#6b7280", fontWeight: 500 }}>
                                Уже обработан
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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

export default AdminJoinRequests;