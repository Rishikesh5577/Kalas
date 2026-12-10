package com.kalas.hospitality.domain;

import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "ingredients")
public class Ingredient extends BaseTenantDocument {
    private String name;
    private String unit;
    private double currentQuantity;
    private double reorderThreshold;
    private long unitCostMinor;
    private String currency = "INR";

    public boolean isLowStock() {
        return currentQuantity <= reorderThreshold;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getUnit() { return unit; }
    public void setUnit(String unit) { this.unit = unit; }
    public double getCurrentQuantity() { return currentQuantity; }
    public void setCurrentQuantity(double currentQuantity) { this.currentQuantity = currentQuantity; }
    public double getReorderThreshold() { return reorderThreshold; }
    public void setReorderThreshold(double reorderThreshold) { this.reorderThreshold = reorderThreshold; }
    public long getUnitCostMinor() { return unitCostMinor; }
    public void setUnitCostMinor(long unitCostMinor) { this.unitCostMinor = unitCostMinor; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
}
