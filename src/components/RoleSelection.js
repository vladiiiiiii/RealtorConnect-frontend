import React from 'react';
import { Button } from 'react-bootstrap';

const RoleSelection = ({ onRoleSelect }) => {
  return (
    <div className="role-selection">
      <h3 className="role-title">Выберите кто вы</h3>
      <div className="role-buttons">
        <Button
          className="role-button"
          onClick={() => onRoleSelect('Client')}
        >
          Я клиент
        </Button>
        <Button
          className="role-button secondary"
          onClick={() => onRoleSelect('Realtor')}
        >
          Я риэлтор
        </Button>
      </div>

      <style jsx>{`
        .role-selection {
          text-align: center;
        }

        .role-title {
          font-size: 1.25rem;
          font-weight: 500;
          color: #333;
          margin-bottom: 1.5rem;
        }

        .role-buttons {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          justify-content: center;
        }

        .role-button {
          background-color: #1a73e8;
          border: none;
          padding: 0.75rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 0.5rem;
          transition: background-color 0.2s ease;
        }

        .role-button:hover {
          background-color: #1557b0;
        }

        .role-button.secondary {
          background-color: #6c757d;
        }

        .role-button.secondary:hover {
          background-color: #5a6268;
        }
      `}</style>
    </div>
  );
};

export default RoleSelection;