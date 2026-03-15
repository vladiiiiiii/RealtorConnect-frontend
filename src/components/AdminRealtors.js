import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Container,
  Button,
  Table,
  Modal,
  Form,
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
  FaTrash,
  FaUsers,
  FaSyncAlt,
  FaStar,
  FaEye,
  FaLayerGroup,
} from "react-icons/fa";

import {
  adminAddRealtorToGroup,
  adminGetGroups,
  adminGetUsers,
} from "../services/api";
import axios from "axios";

const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

const AdminNav = () => {
  const navBtn = { borderRadius: 14, fontWeight: 600 };

  return (
    <div className="d-flex flex-wrap gap-2">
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

const AdminRealtors = () => {
  const { user, logout } = useContext(AuthContext);

  const [realtors, setRealtors] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedRealtor, setSelectedRealtor] = useState(null);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [acting, setActing] = useState(false);

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const loadData = async () => {
    if (!canUse) return;

    setLoading(true);
    setError("");

    try {
      const [usersRes, groupsRes] = await Promise.all([
        adminGetUsers(),
        adminGetGroups(),
      ]);

      const usersData = usersRes.data || {};
      const groupsData = groupsRes.data?.$values || groupsRes.data || [];

      const fetchedRealtors = usersData.realtors || usersData.Realtors || [];
      setRealtors(Array.isArray(fetchedRealtors) ? fetchedRealtors : []);
      setGroups(Array.isArray(groupsData) ? groupsData : []);
    } catch (err) {
      console.error("AdminRealtors loadData error:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Войдите снова.");
        logout?.();
        setError("Сессия истекла. Войдите снова.");
      } else {
        setError(
          err?.response?.data?.message ||
            err?.response?.data ||
            err?.message ||
            "Не удалось загрузить данные."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canUse) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUse]);

  const openAssignModal = (realtor) => {
    setSelectedRealtor(realtor);
    setSelectedGroupId(realtor.groupId || "");
    setShowAssignModal(true);
  };

  const closeAssignModal = () => {
    setSelectedRealtor(null);
    setSelectedGroupId("");
    setShowAssignModal(false);
  };

  const handleAssign = async () => {
    if (!selectedRealtor?.id || !selectedGroupId) {
      toast.error("Выберите группу.");
      return;
    }

    setActing(true);
    try {
      await adminAddRealtorToGroup(selectedGroupId, selectedRealtor.id);
      toast.success("Риэлтор назначен в группу.");
      closeAssignModal();
      await loadData();
    } catch (err) {
      console.error("assign realtor error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Ошибка при назначении риэлтора."
      );
    } finally {
      setActing(false);
    }
  };

  const openDeleteModal = (realtor) => {
    setSelectedRealtor(realtor);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setSelectedRealtor(null);
    setShowDeleteModal(false);
  };

  const handleDeleteRealtor = async () => {
    if (!selectedRealtor?.id) return;

    setActing(true);
    try {
      const token = localStorage.getItem("token");

      await axios.delete(`${API_BASE_URL}/api/Realtors/${selectedRealtor.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      toast.success("Риэлтор удалён.");
      setRealtors((prev) => prev.filter((r) => r.id !== selectedRealtor.id));
      closeDeleteModal();
    } catch (err) {
      console.error("delete realtor error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Ошибка при удалении риэлтора."
      );
    } finally {
      setActing(false);
    }
  };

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
              Риэлторы
            </h1>
            <div style={{ marginTop: 8, color: "#6b7280" }}>
              Просмотр риэлторов, переход в профиль, назначение в группу и удаление.
            </div>
          </Col>

          <Col lg={6} className="d-flex justify-content-lg-end">
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="outline-secondary"
                onClick={loadData}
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
          Загрузка риэлторов...
        </div>
      )}

      {error && <Alert variant="danger">{error}</Alert>}

      {!loading && !error && (
        <>
          {realtors.length === 0 ? (
            <Alert
              variant="light"
              style={{
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background: "#fff",
              }}
            >
              Риэлторов пока нет.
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
                      <th>Имя</th>
                      <th>Email</th>
                      <th>Группа</th>
                      <th>Переходы</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {realtors.map((realtor) => (
                      <tr key={realtor.id}>
                        <td style={{ fontWeight: 700 }}>{realtor.id}</td>
                        <td>
                          {realtor.firstName || "—"} {realtor.lastName || ""}
                        </td>
                        <td>{realtor.email || "—"}</td>
                        <td>
                          {realtor.group ? (
                            <Badge bg="info" pill>
                              {realtor.group.name}
                            </Badge>
                          ) : (
                            <Badge bg="secondary" pill>
                              Нет группы
                            </Badge>
                          )}
                        </td>
                        <td>
                          <Link
                            to={`/public/realtor/${realtor.id}`}
                            style={{ textDecoration: "none", fontWeight: 600 }}
                          >
                            <FaEye className="me-2" />
                            Профиль
                          </Link>
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-2">
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => openAssignModal(realtor)}
                              style={{ borderRadius: 12, fontWeight: 600 }}
                            >
                              <FaLayerGroup className="me-2" />
                              В группу
                            </Button>

                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => openDeleteModal(realtor)}
                              style={{ borderRadius: 12, fontWeight: 600 }}
                            >
                              <FaTrash className="me-2" />
                              Удалить
                            </Button>
                          </div>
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

      <Modal show={showAssignModal} onHide={closeAssignModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Назначить риэлтора в группу</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Риэлтор</Form.Label>
            <Form.Control
              type="text"
              disabled
              value={
                selectedRealtor
                  ? `${selectedRealtor.firstName || ""} ${selectedRealtor.lastName || ""}`.trim()
                  : ""
              }
              style={{ borderRadius: 12 }}
            />
          </Form.Group>

          <Form.Group>
            <Form.Label>Группа</Form.Label>
            <Form.Select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              style={{ borderRadius: 12 }}
            >
              <option value="">Выберите группу</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeAssignModal}>
            Отмена
          </Button>
          <Button variant="primary" onClick={handleAssign} disabled={acting}>
            {acting ? "Сохраняем..." : "Назначить"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDeleteModal} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Удалить риэлтора</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>
            {selectedRealtor?.firstName} {selectedRealtor?.lastName}
          </div>
          <div style={{ color: "#6b7280" }}>
            Это действие нельзя отменить.
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeDeleteModal}>
            Отмена
          </Button>
          <Button variant="danger" onClick={handleDeleteRealtor} disabled={acting}>
            {acting ? "Удаляем..." : "Удалить"}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminRealtors;