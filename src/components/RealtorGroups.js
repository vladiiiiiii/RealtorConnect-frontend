import React, { useState, useEffect, useContext, useCallback } from "react";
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
import axios from "axios";
import {
  FaHome,
  FaUsers,
  FaPaperPlane,
  FaBuilding,
  FaSignOutAlt,
  FaSyncAlt,
  FaCheckCircle,
} from "react-icons/fa";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const RealtorGroups = () => {
  const { user, logout } = useContext(AuthContext);

  const [groups, setGroups] = useState([]);
  const [currentGroup, setCurrentGroup] = useState(null);
  const [groupId, setGroupId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [actingGroupId, setActingGroupId] = useState(null);
  const [leaving, setLeaving] = useState(false);

  const getErrorMessage = (err, fallback) => {
    if (typeof err?.response?.data === "string") return err.response.data;
    return err?.response?.data?.message || err?.message || fallback;
  };

  const fetchUserProfile = useCallback(async () => {
    if (!user) return null;

    const response = await axios.get(`${API_BASE_URL}/api/Realtors/${user.id}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    const actualGroupId = response.data?.groupId ?? null;
    setGroupId(actualGroupId);
    return actualGroupId;
  }, [user]);

  const fetchGroups = useCallback(async () => {
    if (!user || user.role !== "Realtor") return [];

    const response = await axios.get(`${API_BASE_URL}/api/RealtorGroups`, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    const groupsData = response.data?.$values || response.data || [];
    const normalizedGroups = Array.isArray(groupsData) ? groupsData : [];
    setGroups(normalizedGroups);
    return normalizedGroups;
  }, [user]);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "Realtor") {
      setPageError("Доступно только для риэлторов.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setPageError("");

    try {
      const [actualGroupId, groupsData] = await Promise.all([fetchUserProfile(), fetchGroups()]);

      if (actualGroupId) {
        const foundGroup = groupsData.find((g) => g.id === actualGroupId);
        setCurrentGroup(foundGroup || null);
      } else {
        setCurrentGroup(null);
      }
    } catch (err) {
      console.error("Error loading groups page:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Пожалуйста, войдите снова.");
        logout?.();
        setPageError("Сессия истекла. Пожалуйста, войдите снова.");
      } else {
        setPageError(getErrorMessage(err, "Не удалось загрузить группы."));
      }
    } finally {
      setLoading(false);
    }
  }, [user, logout, fetchGroups, fetchUserProfile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRequestJoin = async (selectedGroupId) => {
    if (!user) return;

    setActingGroupId(selectedGroupId);

    try {
      await axios.post(
        `${API_BASE_URL}/api/RealtorGroups/${selectedGroupId}/request-join`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success("Запрос на вступление отправлен.");
      await loadData();
    } catch (err) {
      console.error("Error sending join request:", err);
      const errorMessage = getErrorMessage(err, "Ошибка при отправке запроса.");

      if (errorMessage === "You are already a member of a group") {
        toast.info("Вы уже состоите в группе. Покиньте её, чтобы вступить в другую.");
      } else if (errorMessage === "You already have a pending join request") {
        toast.info("У вас уже есть ожидающий запрос на вступление.");
      } else if (errorMessage === "Invalid user ID in token.") {
        toast.error("Ошибка авторизации. Пожалуйста, войдите снова.");
        logout?.();
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setActingGroupId(null);
    }
  };

  const handleLeaveGroup = async () => {
    if (!user) return;

    setLeaving(true);

    try {
      await axios.post(
        `${API_BASE_URL}/api/RealtorGroups/leave-group`,
        {},
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      toast.success("Вы успешно покинули группу.");
      await loadData();
    } catch (err) {
      console.error("Error leaving group:", err);
      const errorMessage = getErrorMessage(err, "Ошибка при выходе из группы.");

      if (errorMessage === "Invalid user ID in token.") {
        toast.error("Ошибка авторизации. Пожалуйста, войдите снова.");
        logout?.();
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setLeaving(false);
    }
  };

  if (!user || user.role !== "Realtor") {
    return (
      <Container className="my-5">
        <Alert variant="danger" style={{ borderRadius: 16 }}>
          Эта страница доступна только для риэлторов.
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
              Подача заявки на вступление и управление своей группой.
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

              {groupId && (
                <Link to="/realtor/group-apartments" style={{ textDecoration: "none" }}>
                  <Button variant="outline-primary" style={{ borderRadius: 14, fontWeight: 600 }}>
                    <FaBuilding className="me-2" />
                    Квартиры группы
                  </Button>
                </Link>
              )}

              <Link to="/my-clients" style={{ textDecoration: "none" }}>
                <Button variant="outline-primary" style={{ borderRadius: 14, fontWeight: 600 }}>
                  <FaUsers className="me-2" />
                  Мои клиенты
                </Button>
              </Link>

              <Link to="/" style={{ textDecoration: "none" }}>
                <Button variant="outline-secondary" style={{ borderRadius: 14, fontWeight: 600 }}>
                  <FaHome className="me-2" />
                  На главную
                </Button>
              </Link>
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

      {!loading && pageError && (
        <Alert variant="danger" style={{ borderRadius: 16 }}>
          {pageError}
        </Alert>
      )}

      {!loading && !pageError && currentGroup && (
        <Card
          style={{
            borderRadius: 20,
            border: "1px solid #dbeafe",
            background: "linear-gradient(135deg, #eff6ff 0%, #f8fbff 100%)",
            boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
            marginBottom: 20,
          }}
        >
          <Card.Body
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ color: "#1d4ed8", fontWeight: 800, fontSize: "1.05rem" }}>
                <FaCheckCircle className="me-2" />
                Вы состоите в группе
              </div>
              <div style={{ color: "#374151", marginTop: 6 }}>
                Текущая группа: <strong>{currentGroup.name}</strong>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2">
              <Link to="/realtor/group-apartments" style={{ textDecoration: "none" }}>
                <Button variant="outline-primary" style={{ borderRadius: 14, fontWeight: 700 }}>
                  <FaBuilding className="me-2" />
                  Квартиры группы
                </Button>
              </Link>

              <Button
                variant="outline-danger"
                onClick={handleLeaveGroup}
                disabled={leaving}
                style={{ borderRadius: 14, fontWeight: 700 }}
              >
                <FaSignOutAlt className="me-2" />
                {leaving ? "Выходим..." : "Покинуть группу"}
              </Button>
            </div>
          </Card.Body>
        </Card>
      )}

      {!loading && !pageError && (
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
                      <th>#</th>
                      <th>Название группы</th>
                      <th>Участники</th>
                      <th>Статус</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group, index) => {
                      const inThisGroup = groupId && Number(groupId) === Number(group.id);
                      const membersCount =
                        group.realtors?.length ||
                        group.realtors?.$values?.length ||
                        0;

                      return (
                        <tr key={group.id}>
                          <td style={{ fontWeight: 700 }}>{index + 1}</td>
                          <td style={{ fontWeight: 600 }}>{group.name}</td>
                          <td>{membersCount}</td>
                          <td>
                            {inThisGroup ? (
                              <Badge bg="success" pill>
                                Ваша группа
                              </Badge>
                            ) : (
                              <Badge bg="secondary" pill>
                                Доступна
                              </Badge>
                            )}
                          </td>
                          <td>
                            {inThisGroup ? (
                              <div className="d-flex flex-wrap gap-2">
                                <Link
                                  to="/realtor/group-apartments"
                                  style={{ textDecoration: "none" }}
                                >
                                  <Button
                                    variant="outline-success"
                                    size="sm"
                                    style={{ borderRadius: 12, fontWeight: 600 }}
                                  >
                                    <FaBuilding className="me-2" />
                                    Квартиры группы
                                  </Button>
                                </Link>

                                <Button
                                  variant="outline-danger"
                                  size="sm"
                                  onClick={handleLeaveGroup}
                                  disabled={leaving}
                                  style={{ borderRadius: 12, fontWeight: 600 }}
                                >
                                  <FaSignOutAlt className="me-2" />
                                  Покинуть
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="outline-primary"
                                size="sm"
                                onClick={() => handleRequestJoin(group.id)}
                                disabled={!!currentGroup || actingGroupId === group.id}
                                style={{ borderRadius: 12, fontWeight: 600 }}
                              >
                                <FaPaperPlane className="me-2" />
                                {actingGroupId === group.id ? "Отправка..." : "Отправить запрос"}
                              </Button>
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

export default RealtorGroups;