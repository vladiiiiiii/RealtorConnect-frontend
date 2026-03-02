// src/components/ReviewsModal.jsx
import React, { useMemo } from "react";
import { Modal, Button, Card, Row, Col, Form, Badge } from "react-bootstrap";
import { FaStar } from "react-icons/fa";
import { API_BASE_URL } from "../services/api";

const clampRating = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(5, n));
};

const Stars = ({ value = 0, size = 16 }) => {
  const v = clampRating(value);
  const full = Math.round(v);
  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <FaStar
          key={i}
          size={size}
          style={{
            opacity: i < full ? 1 : 0.25,
            transform: "translateY(-1px)",
          }}
        />
      ))}
    </span>
  );
};

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  return [];
};

export default function ReviewsModal({
  show,
  onHide,

  // данные
  reviewsSummary,
  reviews,
  myReview,

  // форма
  canLeaveReview,
  reviewRating,
  setReviewRating,
  reviewComment,
  setReviewComment,
  sendingReview,
  onSubmitReview,
}) {
  const list = useMemo(() => normalizeList(reviews), [reviews]);

  const avg = Number(reviewsSummary?.averageRating || 0);
  const cnt = Number(reviewsSummary?.reviewsCount || 0);

  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Modal.Header closeButton style={{ borderBottom: "1px solid #e5e7eb" }}>
        <Modal.Title style={{ fontWeight: 800 }}>Отзывы</Modal.Title>
      </Modal.Header>

      <Modal.Body style={{ background: "#f8fafc" }}>
        {/* Сводка */}
        <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb" }}>
          <Card.Body style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ color: "#6b7280", fontSize: 13, marginBottom: 6 }}>Средняя оценка</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Stars value={avg} size={16} />
                <div style={{ fontWeight: 800, fontSize: 18 }}>{avg.toFixed(2)}</div>
                <div style={{ color: "#6b7280" }}>({cnt} шт.)</div>
              </div>
            </div>

            {myReview ? (
              <Badge bg="secondary" style={{ padding: "10px 12px", borderRadius: 999 }}>
                Ваш отзыв: {myReview.rating}/5
              </Badge>
            ) : (
              canLeaveReview && (
                <Badge bg="light" text="dark" style={{ padding: "10px 12px", borderRadius: 999 }}>
                  Можно оставить отзыв
                </Badge>
              )
            )}
          </Card.Body>
        </Card>

        {/* Мой отзыв */}
        {myReview && (
          <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginTop: 12 }}>
            <Card.Body>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div style={{ fontWeight: 800 }}>Ваш отзыв</div>
                <div style={{ color: "#6b7280", fontSize: 13 }}>
                  {myReview.createdAtUtc ? new Date(myReview.createdAtUtc).toLocaleString() : ""}
                </div>
              </div>

              <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                <Stars value={myReview.rating} size={16} />
                <div style={{ fontWeight: 800 }}>{myReview.rating}/5</div>
              </div>

              {myReview.comment && <div style={{ marginTop: 10 }}>{myReview.comment}</div>}
            </Card.Body>
          </Card>
        )}

        {/* Форма */}
        {canLeaveReview && !myReview && (
          <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginTop: 12 }}>
            <Card.Body>
              <div style={{ fontWeight: 800, marginBottom: 10 }}>Оставить отзыв</div>

              <Row className="g-3">
                <Col md={3}>
                  <Form.Label>Рейтинг</Form.Label>
                  <Form.Select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}>
                    <option value={5}>5</option>
                    <option value={4}>4</option>
                    <option value={3}>3</option>
                    <option value={2}>2</option>
                    <option value={1}>1</option>
                  </Form.Select>
                </Col>

                <Col md={9}>
                  <Form.Label>Комментарий (необязательно)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    maxLength={2000}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Например: Всё понравилось, рекомендую"
                  />
                  <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                    {reviewComment.length}/2000
                  </div>
                </Col>
              </Row>

              <div style={{ marginTop: 12 }}>
                <Button
                  disabled={sendingReview}
                  onClick={onSubmitReview}
                  style={{
                    background: "#111827",
                    border: "none",
                    padding: "10px 16px",
                    borderRadius: 10,
                    fontWeight: 700,
                  }}
                >
                  {sendingReview ? "Отправка..." : "Отправить (на модерацию)"}
                </Button>
              </div>
            </Card.Body>
          </Card>
        )}

        {/* Список отзывов */}
        <div style={{ marginTop: 12 }}>
          {list.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {list.map((rv) => {
                const authorName = rv?.authorDisplayName || "Пользователь";
                const authorPhoto = rv?.authorPhotoUrl
                  ? `${API_BASE_URL}${rv.authorPhotoUrl}`
                  : "https://via.placeholder.com/48?text=U";

                return (
                  <Card key={rv.id} style={{ borderRadius: 12, border: "1px solid #e5e7eb" }}>
                    <Card.Body>
                      <div style={{ display: "flex", gap: 12 }}>
                        <img
                          src={authorPhoto}
                          alt={authorName}
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 999,
                            objectFit: "cover",
                            border: "1px solid #e5e7eb",
                          }}
                        />

                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                            <div style={{ fontWeight: 800 }}>{authorName}</div>
                            <div style={{ color: "#6b7280", fontSize: 13 }}>
                              {rv.createdAtUtc ? new Date(rv.createdAtUtc).toLocaleString() : ""}
                            </div>
                          </div>

                          <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 10 }}>
                            <Stars value={rv.rating} size={15} />
                            <div style={{ fontWeight: 800 }}>{rv.rating}/5</div>
                          </div>

                          {rv.comment && <div style={{ marginTop: 8 }}>{rv.comment}</div>}
                        </div>
                      </div>
                    </Card.Body>
                  </Card>
                );
              })}
            </div>
          ) : (
            <p className="text-muted" style={{ marginTop: 6 }}>
              Одобренных отзывов пока нет.
            </p>
          )}
        </div>
      </Modal.Body>

      <Modal.Footer style={{ borderTop: "1px solid #e5e7eb" }}>
        <Button variant="secondary" onClick={onHide}>
          Закрыть
        </Button>
      </Modal.Footer>
    </Modal>
  );
}