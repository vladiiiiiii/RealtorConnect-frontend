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
  FaPlus,
  FaTrash,
  FaUsers,
  FaEye,
  FaStar,
  FaSyncAlt,
} from "react-icons/fa";

import {
  adminCreateGroup,
  adminDeleteGroup,
  adminGetGroups,
  adminGetRealtorsInGroup,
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

const AdminGroups = () => {
  const { user, logout } = useContext(AuthContext);

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRealtorsModal, setShowRealtorsModal] = useState(false);

  const [newGroupName, setNewGroupName] = useState("");
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [realtors, setRealtors] = useState([]);
  const [realtorsLoading, setRealtorsLoading] = useState(false);
  const [acting, setActing] = useState(false);

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const loadGroups = async () => {
    if (!canUse) return;

    setLoading(true);
    setError("");

    try {
      const res = await adminGetGroups();
      const list = res.data?.$values || res.data || [];
      setGroups(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("adminGetGroups error:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Войдите снова.");
        logout?.();
        setError("Сессия истекла. Войдите снова.");
      } else {
        setError(
          err?.response?.data?.message ||
            err?.response?.data ||
            err?.message ||
            "Не удалось загрузить группы."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canUse) return;
    loadGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUse]);

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error("Название группы не может быть пустым.");
      return;
    }

    setActing(true);
    try {
      await adminCreateGroup({ name: newGroupName.trim() });
      toast.success("Группа создана.");
      setShowCreateModal(false);
      setNewGroupName("");
      await loadGroups();
    } catch (err) {
      console.error("adminCreateGroup error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Ошибка при создании группы."
      );
    } finally {
      setActing(false);
    }
  };

  const openDeleteModal = (group) => {
    setSelectedGroup(group);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setSelectedGroup(null);
    setShowDeleteModal(false);
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroup?.id) return;

    setActing(true);
    try {
      await adminDeleteGroup(selectedGroup.id);
      toast.success("Группа удалена.");
      setGroups((prev) => prev.filter((g) => g.id !== selectedGroup.id));
      closeDeleteModal();
    } catch (err) {
      console.error("adminDeleteGroup error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Ошибка при удалении группы."
      );
    } finally {
      setActing(false);
    }
  };

  const openRealtorsModal = async (group) => {
    setSelectedGroup(group);
    setShowRealtorsModal(true);
    setRealtors([]);
    setRealtorsLoading(true);

    try {
      const res = await adminGetRealtorsInGroup(group.id);
      const list = res.data?.$values || res.data || [];
      setRealtors(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("adminGetRealtorsInGroup error:", err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data ||
          err?.message ||
          "Не удалось загрузить риэлторов группы."
      );
    } finally {
      setRealtorsLoading(false);
    }
  };

  const closeRealtorsModal = () => {
    setSelectedGroup(null);
    setRealtors([]);
    setShowRealtorsModal(false);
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
              Группы риэлторов
            </h1>
            <div style={{ marginTop: 8, color: "#6b7280" }}>
              Создание групп, просмотр состава группы и удаление.
            </div>
          </Col>

          <Col lg={6} className="d-flex justify-content-lg-end">
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => setShowCreateModal(true)}
                style={{ borderRadius: 14, fontWeight: 600 }}
              >
                <FaPlus className="me-2" />
                Создать группу
              </Button>

              <Button
                variant="outline-secondary"
                onClick={loadGroups}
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
          Загрузка групп...
        </div>
      )}

      {error && <Alert variant="danger">{error}</Alert>}

      {!loading && !error && (
        <>
          {groups.length === 0 ? (
            <Alert
              variant="light"
              style={{
                borderRadius: 16,
                border: "1px solid #e5e7eb",
                background: "#fff",
              }}
            >
              Групп пока нет.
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
                      <th>Название</th>
                      <th>Количество риэлторов</th>
                      <th>Статус</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => {
                      const count = group.realtors?.length || 0;

                      return (
                        <tr key={group.id}>
                          <td style={{ fontWeight: 700 }}>{group.id}</td>
                          <td>{group.name}</td>
                          <td>{count}</td>
                          <td>
                            <Badge bg={count > 0 ? "success" : "secondary"} pill>
                              {count > 0 ? "Есть участники" : "Пустая группа"}
                            </Badge>
                          </td>
                          <td>
                            <div className="d-flex flex-wrap gap-2">
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => openRealtorsModal(group)}
                                style={{ borderRadius: 12, fontWeight: 600 }}
                              >
                                <FaEye className="me-2" />
                                Состав
                              </Button>

                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => openDeleteModal(group)}
                                style={{ borderRadius: 12, fontWeight: 600 }}
                              >
                                <FaTrash className="me-2" />
                                Удалить
                              </Button>
                            </div>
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

      <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Создать группу</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group>
            <Form.Label>Название группы</Form.Label>
            <Form.Control
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Введите название группы"
              style={{ borderRadius: 12 }}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
            Отмена
          </Button>
          <Button variant="primary" onClick={handleCreateGroup} disabled={acting}>
            {acting ? "Создаём..." : "Создать"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDeleteModal} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Удалить группу</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>
            {selectedGroup?.name}
          </div>
          <div style={{ color: "#6b7280" }}>
            Все риэлторы этой группы будут отвязаны. Это действие нельзя отменить.
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeDeleteModal}>
            Отмена
          </Button>
          <Button variant="danger" onClick={handleDeleteGroup} disabled={acting}>
            {acting ? "Удаляем..." : "Удалить"}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showRealtorsModal} onHide={closeRealtorsModal} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Состав группы: {selectedGroup?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {realtorsLoading ? (
            <div className="d-flex align-items-center gap-2">
              <Spinner size="sm" />
              Загрузка...
            </div>
          ) : realtors.length === 0 ? (
            <Alert variant="light">В этой группе пока нет риэлторов.</Alert>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Имя</th>
                    <th>Email</th>
                    <th>Профиль</th>
                  </tr>
                </thead>
                <tbody>
                  {realtors.map((realtor) => (
                    <tr key={realtor.id}>
                      <td>{realtor.id}</td>
                      <td>
                        {realtor.firstName || "—"} {realtor.lastName || ""}
                      </td>
                      <td>{realtor.email || "—"}</td>
                      <td>
                        <Link
                          to={`/public/realtor/${realtor.id}`}
                          style={{ textDecoration: "none", fontWeight: 600 }}
                        >
                          Открыть профиль →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Modal.Body>
      </Modal>
    </Container>
  );
};

export default AdminGroups;