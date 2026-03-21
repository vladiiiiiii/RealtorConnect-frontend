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
  FaUserMinus,
  FaExclamationTriangle,
} from "react-icons/fa";

import {
  adminAddRealtorToGroup,
  adminGetGroups,
  adminGetUsers,
} from "../services/api";
import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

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
  const [showActionModal, setShowActionModal] = useState(false);

  const [selectedRealtor, setSelectedRealtor] = useState(null);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [acting, setActing] = useState(false);

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const getErrorMessage = (err, fallback) => {
    if (typeof err?.response?.data === "string") return err.response.data;
    return err?.response?.data?.message || err?.response?.data || err?.message || fallback;
  };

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
        setError(getErrorMessage(err, "Не удалось загрузить данные."));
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
      toast.error(getErrorMessage(err, "Ошибка при назначении риэлтора."));
    } finally {
      setActing(false);
    }
  };

  const openActionModal = (realtor) => {
    setSelectedRealtor(realtor);
    setShowActionModal(true);
  };

  const closeActionModal = () => {
    setSelectedRealtor(null);
    setShowActionModal(false);
  };

  const handleRemoveFromGroup = async () => {
    if (!selectedRealtor?.id || !selectedRealtor?.groupId) {
      toast.error("Риэлтор не состоит в группе.");
      return;
    }

    setActing(true);
    try {
      const token = localStorage.getItem("token");

      await axios.delete(
        `${API_BASE_URL}/api/Admin/groups/${selectedRealtor.groupId}/realtors/${selectedRealtor.id}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      toast.success("Риэлтор удалён из группы.");
      closeActionModal();
      await loadData();
    } catch (err) {
      console.error("remove realtor from group error:", err);
      toast.error(getErrorMessage(err, "Ошибка при удалении риэлтора из группы."));
    } finally {
      setActing(false);
    }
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

      toast.success("Риэлтор удалён из системы.");
      closeActionModal();
      await loadData();
    } catch (err) {
      console.error("delete realtor error:", err);
      toast.error(getErrorMessage(err, "Ошибка при удалении риэлтора."));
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
              Просмотр риэлторов, переход в профиль, назначение в группу, удаление из группы или из системы.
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
                              onClick={() => openActionModal(realtor)}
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

      <Modal show={showActionModal} onHide={closeActionModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Действия с риэлтором</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div
            style={{
              borderRadius: 16,
              padding: 16,
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
              marginBottom: 18,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: "1.05rem", color: "#111827" }}>
              {selectedRealtor?.firstName} {selectedRealtor?.lastName}
            </div>
            <div style={{ color: "#6b7280", marginTop: 6 }}>
              {selectedRealtor?.email || "—"}
            </div>
            <div style={{ marginTop: 10 }}>
              {selectedRealtor?.group ? (
                <Badge bg="info" pill>
                  Группа: {selectedRealtor.group.name}
                </Badge>
              ) : (
                <Badge bg="secondary" pill>
                  Без группы
                </Badge>
              )}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 12,
              flexDirection: "column",
            }}
          >
            <div
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 16,
                padding: 16,
                background: "#fff",
              }}
            >
              <div style={{ fontWeight: 700, color: "#111827", marginBottom: 6 }}>
                <FaUserMinus className="me-2" />
                Удалить только из группы
              </div>
              <div style={{ color: "#6b7280", fontSize: 14, marginBottom: 12 }}>
                Риэлтор останется в системе, но будет отвязан от текущей группы.
              </div>
              <Button
                variant="outline-warning"
                onClick={handleRemoveFromGroup}
                disabled={acting || !selectedRealtor?.groupId}
                style={{ borderRadius: 12, fontWeight: 700 }}
              >
                {acting ? "Обрабатываем..." : "Удалить из группы"}
              </Button>
              {!selectedRealtor?.groupId && (
                <div style={{ color: "#9ca3af", fontSize: 13, marginTop: 8 }}>
                  Риэлтор сейчас не состоит в группе.
                </div>
              )}
            </div>

            <div
              style={{
                border: "1px solid #fecaca",
                borderRadius: 16,
                padding: 16,
                background: "#fef2f2",
              }}
            >
              <div style={{ fontWeight: 700, color: "#991b1b", marginBottom: 6 }}>
                <FaExclamationTriangle className="me-2" />
                Удалить из системы полностью
              </div>
              <div style={{ color: "#7f1d1d", fontSize: 14, marginBottom: 12 }}>
                Риэлтор будет полностью удалён из системы. Это действие нельзя отменить.
              </div>
              <Button
                variant="danger"
                onClick={handleDeleteRealtor}
                disabled={acting}
                style={{ borderRadius: 12, fontWeight: 700 }}
              >
                {acting ? "Удаляем..." : "Удалить из системы"}
              </Button>
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeActionModal}>
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminRealtors;