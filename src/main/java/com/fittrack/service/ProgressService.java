package com.fittrack.service;

import com.fittrack.dao.ProgressDAO;
import com.fittrack.exception.ValidationException;
import com.fittrack.model.Progress;
import com.fittrack.util.ValidationUtil;

import java.sql.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Service managing user fitness logs, trend calculations, and progress analytics.
 */
public class ProgressService {

    private final ProgressDAO progressDAO;

    public ProgressService() {
        this.progressDAO = new ProgressDAO();
    }

    public ProgressService(ProgressDAO progressDAO) {
        this.progressDAO = progressDAO;
    }

    public Progress logProgress(int userId, double weight, double height,
                                String bodyMeasurement, String fitnessGoal, Date recordDate) 
            throws ValidationException {
        ValidationUtil.validatePositiveNumber(weight, "Weight");
        ValidationUtil.validatePositiveNumber(height, "Height");
        ValidationUtil.validateNotEmpty(fitnessGoal, "Fitness Goal");

        Progress p = new Progress(
                0,
                userId,
                Math.round(weight * 100.0) / 100.0,
                Math.round(height * 100.0) / 100.0,
                bodyMeasurement != null ? bodyMeasurement.trim() : "",
                fitnessGoal.trim(),
                recordDate != null ? recordDate : new Date(System.currentTimeMillis())
        );

        progressDAO.save(p);
        return p;
    }

    public List<Progress> getProgressHistory(int userId) {
        return progressDAO.findByUserId(userId);
    }

    public Progress getLatestProgress(int userId) {
        return progressDAO.findLatestByUserId(userId);
    }

    public boolean deleteProgress(int id) {
        return progressDAO.delete(id);
    }

    public boolean deleteProgress(int id, int userId) {
        return progressDAO.deleteByIdAndUserId(id, userId);
    }

    /**
     * Calculates overall progress summary for dashboard metrics.
     */
    public Map<String, Object> calculateProgressSummary(int userId) {
        List<Progress> list = progressDAO.findByUserId(userId);
        Map<String, Object> summary = new HashMap<>();

        if (list == null || list.isEmpty()) {
            summary.put("hasData", false);
            summary.put("currentWeight", 0.0);
            summary.put("startWeight", 0.0);
            summary.put("netChange", 0.0);
            summary.put("currentBmi", 0.0);
            summary.put("bmiCategory", "N/A");
            summary.put("logsCount", 0);
            return summary;
        }

        Progress latest = list.get(0);
        Progress earliest = list.get(list.size() - 1);
        double netChange = Math.round((latest.getWeight() - earliest.getWeight()) * 10.0) / 10.0;

        summary.put("hasData", true);
        summary.put("currentWeight", latest.getWeight());
        summary.put("startWeight", earliest.getWeight());
        summary.put("netChange", netChange);
        summary.put("currentBmi", latest.calculateBMI());
        summary.put("bmiCategory", latest.getBMICategory());
        summary.put("currentGoal", latest.getFitnessGoal());
        summary.put("logsCount", list.size());

        return summary;
    }

    /**
     * Builds a chronological JSON payload (oldest to newest) for Chart.js
     * containing date labels, weights (kg), BMI values, and fitness goals.
     */
    public static String buildChartDataJson(List<Progress> progressList) {
        if (progressList == null || progressList.isEmpty()) {
            return "{\"labels\":[],\"weights\":[],\"bmis\":[],\"goals\":[]}";
        }

        List<Progress> chronological = new java.util.ArrayList<>(progressList);
        chronological.sort((a, b) -> {
            if (a.getRecordDate() != null && b.getRecordDate() != null) {
                int cmp = a.getRecordDate().compareTo(b.getRecordDate());
                if (cmp != 0) {
                    return cmp;
                }
            } else if (a.getRecordDate() != null) {
                return 1;
            } else if (b.getRecordDate() != null) {
                return -1;
            }
            return Integer.compare(a.getId(), b.getId());
        });

        StringBuilder labels = new StringBuilder("[");
        StringBuilder weights = new StringBuilder("[");
        StringBuilder bmis = new StringBuilder("[");
        StringBuilder goals = new StringBuilder("[");

        for (int i = 0; i < chronological.size(); i++) {
            Progress p = chronological.get(i);
            if (i > 0) {
                labels.append(',');
                weights.append(',');
                bmis.append(',');
                goals.append(',');
            }
            String dateLabel = p.getRecordDate() != null ? p.getRecordDate().toString() : "N/A";
            labels.append('"').append(escapeJson(dateLabel)).append('"');
            weights.append(p.getWeight());
            bmis.append(p.calculateBMI());
            goals.append('"').append(escapeJson(p.getFitnessGoal() != null ? p.getFitnessGoal() : "")).append('"');
        }

        labels.append(']');
        weights.append(']');
        bmis.append(']');
        goals.append(']');

        return "{\"labels\":" + labels
                + ",\"weights\":" + weights
                + ",\"bmis\":" + bmis
                + ",\"goals\":" + goals + "}";
    }

    private static String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                case '<' -> sb.append("\\u003c");
                case '>' -> sb.append("\\u003e");
                default -> sb.append(c);
            }
        }
        return sb.toString();
    }
}
