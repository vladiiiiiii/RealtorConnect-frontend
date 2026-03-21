import React, { useState, useEffect, useContext, useCallback } from "react";
import {
  Container,
  Alert,
  Card,
  Row,
  Col,
  Spinner,
  Button,
  Badge,
  Modal,
  Table,
} from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import axios from "axios";
import {
  FaHome,
  FaUsers,
  FaBuilding,
  FaSyncAlt,
  FaMapMarkerAlt,
  FaRulerCombined,
  FaArrowRight,
  FaEye,
} from "react-icons/fa";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

const RealtorGroupApartments = () => {
  const { user, logout } = useContext(AuthContext);

  const [apartments, setApartments] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [groupId, setGroupId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [showMembersModal, setShowMembersModal] = useState(false);
  const [groupMembers, setGroupMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const getErrorMessage = (err, fallback) => {
    if (typeof err?.response?.data === "string") return err.response.data;
    return err?.response?.data?.message || err?.message || fallback;
  };

  const fetchGroupApartments = useCallback(async () => {
    if (!user || user.role !== "Realtor") {
      setPageError("Доступно только для риэлторов.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setPageError("");

    try {
      const profileResponse = await axios.get(`${API_BASE_URL}/api/Realtors/${user.id}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      const actualGroupId = profileResponse.data?.groupId ?? null;
      setGroupId(actualGroupId);

      if (!actualGroupId) {
        setApartments([]);
        setGroupName("");
        setPageError("Вы не состоите в группе.");
        setLoading(false);
        return;
      }

      const [apartmentsResponse, groupsResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/RealtorGroups/${actualGroupId}/apartments`, {
          headers: { Authorization: `Bearer ${user.token}` },
        }),
        axios.get(`${API_BASE_URL}/api/RealtorGroups`, {
          headers: { Authorization: `Bearer ${user.token}` },
        }),
      ]);

      const apartmentsData = apartmentsResponse.data?.$values || apartmentsResponse.data || [];
      const groupsData = groupsResponse.data?.$values || groupsResponse.data || [];

      setApartments(Array.isArray(apartmentsData) ? apartmentsData : []);

      const foundGroup = groupsData.find((g) => g.id === actualGroupId);
      setGroupName(foundGroup?.name || "Неизвестная группа");
    } catch (err) {
      console.error("Error fetching group apartments:", err);

      if (err?.response?.status === 401) {
        toast.error("Сессия истекла. Пожалуйста, войдите снова.");
        logout?.();
        setPageError("Сессия истекла. Пожалуйста, войдите снова.");
      } else {
        setPageError(getErrorMessage(err, "Не удалось загрузить квартиры группы."));
      }
    } finally {
      setLoading(false);
    }
  }, [user, logout]);

  const openMembersModal = async () => {
    if (!groupId || !user) return;

    setShowMembersModal(true);
    setMembersLoading(true);
    setGroupMembers([]);

    try {
      const res = await axios.get(`${API_BASE_URL}/api/RealtorGroups/${groupId}/realtors`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      const list = res.data?.$values || res.data || [];
      setGroupMembers(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Error fetching group members:", err);
      toast.error(getErrorMessage(err, "Не удалось загрузить участников группы."));
    } finally {
      setMembersLoading(false);
    }
  };

  const closeMembersModal = () => {
    setShowMembersModal(false);
    setGroupMembers([]);
  };

  useEffect(() => {
    fetchGroupApartments();
  }, [fetchGroupApartments]);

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
          <Col lg={7}>
            <h1 style={{ margin: 0, fontSize: "2rem", fontWeight: 800, color: "#111827" }}>
              Квартиры группы
            </h1>
            <div style={{ marginTop: 8, color: "#6b7280" }}>
              {groupId ? (
                <>
                  Текущая группа:{" "}
                  <span style={{ fontWeight: 700, color: "#2563eb" }}>{groupName}</span>
                </>
              ) : (
                "Просмотр объектов недвижимости вашей группы."
              )}
            </div>
          </Col>

          <Col lg={5} className="d-flex justify-content-lg-end">
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="outline-secondary"
                onClick={fetchGroupApartments}
                disabled={loading}
                style={{ borderRadius: 14, fontWeight: 600 }}
              >
                <FaSyncAlt className="me-2" />
                Обновить
              </Button>

              {groupId && (
                <Button
                  variant="outline-dark"
                  onClick={openMembersModal}
                  style={{ borderRadius: 14, fontWeight: 600 }}
                >
                  <FaUsers className="me-2" />
                  Участники
                </Button>
              )}

              <Link to="/realtor/groups" style={{ textDecoration: "none" }}>
                <Button variant="outline-primary" style={{ borderRadius: 14, fontWeight: 600 }}>
                  <FaUsers className="me-2" />
                  Группы
                </Button>
              </Link>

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
          Загрузка квартир группы...
        </div>
      )}

      {!loading && pageError && (
        <Alert variant="danger" style={{ borderRadius: 16 }}>
          {pageError}
        </Alert>
      )}

      {!loading && !pageError && groupId && (
        <>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
            <div style={{ color: "#6b7280" }}>
              Найдено объектов: <strong style={{ color: "#111827" }}>{apartments.length}</strong>
            </div>
            <Badge
              bg="info"
              pill
              style={{
                padding: "10px 14px",
                fontSize: 14,
                fontWeight: 700,
                background: "#e0f2fe",
                color: "#0369a1",
                border: "1px solid #bae6fd",
              }}
            >
              <FaBuilding className="me-2" />
              {groupName}
            </Badge>
          </div>

          {apartments.length > 0 ? (
            <Row className="g-4">
              {apartments.map((apartment) => (
                <Col key={apartment.id} xs={12} sm={6} lg={4} xl={3}>
                  <Link
                    to={`/apartments/${apartment.id}`}
                    style={{ textDecoration: "none" }}
                  >
                    <Card className="apartment-card">
                      <div className="apartment-image-wrap">
                        <Card.Img
                          variant="top"
                          src={
                            apartment.photoUrl
                              ? `${API_BASE_URL}${apartment.photoUrl}`
                              : "https://via.placeholder.com/600x400?text=Нет+фото"
                          }
                          alt={apartment.address}
                          className="apartment-image"
                        />

                        <div className="group-badge">
                          {apartment.status?.name || "Неизвестно"}
                        </div>
                      </div>

                      <Card.Body className="apartment-body">
                        <div className="apartment-price">
                          {Number(apartment.price || 0).toLocaleString()} ₽
                        </div>

                        <Card.Title className="apartment-title">
                          {apartment.rooms}-комн. квартира
                        </Card.Title>

                        <div className="apartment-address">
                          <FaMapMarkerAlt className="me-2" />
                          {apartment.address || "Адрес не указан"}
                        </div>

                        <div className="apartment-info-grid">
                          <div className="info-chip">
                            <strong>{apartment.area}</strong> м²
                          </div>

                          {apartment.floor !== undefined && apartment.floor !== null && (
                            <div className="info-chip">
                              Этаж <strong>{apartment.floor}</strong>
                            </div>
                          )}

                          {apartment.region?.name && (
                            <div className="info-chip">
                              {apartment.region.name}
                            </div>
                          )}

                          {apartment.housingType && (
                            <div className="info-chip">
                              {String(apartment.housingType).replace("_", " ")}
                            </div>
                          )}

                          {apartment.realtor && (
                            <div className="info-chip">
                              {`${apartment.realtor.firstName || ""} ${apartment.realtor.lastName || ""}`.trim()}
                            </div>
                          )}
                        </div>

                        <Button
                          variant="outline-primary"
                          className="details-btn"
                        >
                          Подробнее
                          <FaArrowRight className="ms-2" />
                        </Button>
                      </Card.Body>
                    </Card>
                  </Link>
                </Col>
              ))}
            </Row>
          ) : (
            <Card
              style={{
                borderRadius: 20,
                border: "1px solid #e5e7eb",
                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
              }}
            >
              <Card.Body style={{ padding: 28, textAlign: "center", color: "#6b7280" }}>
                В вашей группе пока нет квартир.
              </Card.Body>
            </Card>
          )}
        </>
      )}

      <Modal show={showMembersModal} onHide={closeMembersModal} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Участники группы: {groupName}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {membersLoading ? (
            <div className="d-flex align-items-center gap-2">
              <Spinner size="sm" />
              Загрузка участников...
            </div>
          ) : groupMembers.length === 0 ? (
            <Alert variant="light" className="mb-0">
              В этой группе пока нет риэлторов.
            </Alert>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Имя</th>
                    <th>Email</th>
                    <th>Профиль</th>
                  </tr>
                </thead>
                <tbody>
                  {groupMembers.map((member) => (
                    <tr key={member.id}>
                      <td>
                        {(member.firstName || "")} {(member.lastName || "")}
                      </td>
                      <td>{member.email || "—"}</td>
                      <td>
                        <Link
                          to={`/public/realtor/${member.id}`}
                          style={{ textDecoration: "none", fontWeight: 600 }}
                          onClick={closeMembersModal}
                        >
                          <FaEye className="me-2" />
                          Открыть профиль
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

      <style>{`
        .apartment-card {
          height: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 18px;
          overflow: hidden;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
          background: #fff;
        }

        .apartment-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 28px rgba(15, 23, 42, 0.12);
        }

        .apartment-image-wrap {
          position: relative;
          overflow: hidden;
        }

        .apartment-image {
          width: 100%;
          height: 220px;
          object-fit: cover;
          transition: transform 0.25s ease;
        }

        .apartment-card:hover .apartment-image {
          transform: scale(1.03);
        }

        .group-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          background: rgba(17, 24, 39, 0.75);
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          padding: 6px 10px;
          border-radius: 999px;
        }

        .apartment-body {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .apartment-price {
          font-size: 1.25rem;
          font-weight: 800;
          color: #111827;
        }

        .apartment-title {
          margin: 0;
          font-size: 1rem;
          font-weight: 700;
          color: #111827;
        }

        .apartment-address {
          color: #4b5563;
          font-size: 0.95rem;
          line-height: 1.5;
          min-height: 44px;
        }

        .apartment-info-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .info-chip {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 999px;
          padding: 7px 12px;
          font-size: 0.88rem;
          color: #374151;
        }

        .details-btn {
          margin-top: auto;
          width: 100%;
          border-radius: 14px;
          font-weight: 700;
        }
      `}</style>
    </Container>
  );
};

export default RealtorGroupApartments;