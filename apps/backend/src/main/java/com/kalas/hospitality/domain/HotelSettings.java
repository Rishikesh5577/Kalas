package com.kalas.hospitality.domain;

import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "hotels")
public class HotelSettings extends BaseTenantDocument {
    private String businessName;
    private String legalName;
    private String taxId;
    private String currency = "INR";
    private String timezone = "Asia/Kolkata";
    private int defaultTaxRateBps = 500; // 5.00%
    private int serviceChargeBps = 500; // 5.00%
    private String receiptHeader;
    private String receiptFooter;
    private String invoicePrefix = "INV";
    private int maxManagerDiscountPercent = 20;
    private long maxManagerRefundMinor = 250000; // INR 2500.00

    public String getBusinessName() { return businessName; }
    public void setBusinessName(String businessName) { this.businessName = businessName; }
    public String getLegalName() { return legalName; }
    public void setLegalName(String legalName) { this.legalName = legalName; }
    public String getTaxId() { return taxId; }
    public void setTaxId(String taxId) { this.taxId = taxId; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public int getDefaultTaxRateBps() { return defaultTaxRateBps; }
    public void setDefaultTaxRateBps(int defaultTaxRateBps) { this.defaultTaxRateBps = defaultTaxRateBps; }
    public int getServiceChargeBps() { return serviceChargeBps; }
    public void setServiceChargeBps(int serviceChargeBps) { this.serviceChargeBps = serviceChargeBps; }
    public String getReceiptHeader() { return receiptHeader; }
    public void setReceiptHeader(String receiptHeader) { this.receiptHeader = receiptHeader; }
    public String getReceiptFooter() { return receiptFooter; }
    public void setReceiptFooter(String receiptFooter) { this.receiptFooter = receiptFooter; }
    public String getInvoicePrefix() { return invoicePrefix; }
    public void setInvoicePrefix(String invoicePrefix) { this.invoicePrefix = invoicePrefix; }
    public int getMaxManagerDiscountPercent() { return maxManagerDiscountPercent; }
    public void setMaxManagerDiscountPercent(int maxManagerDiscountPercent) { this.maxManagerDiscountPercent = maxManagerDiscountPercent; }
    public long getMaxManagerRefundMinor() { return maxManagerRefundMinor; }
    public void setMaxManagerRefundMinor(long maxManagerRefundMinor) { this.maxManagerRefundMinor = maxManagerRefundMinor; }
}
