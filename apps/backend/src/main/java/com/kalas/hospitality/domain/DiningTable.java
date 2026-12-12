package com.kalas.hospitality.domain;

import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "tables")
public class DiningTable extends BaseTenantDocument {
    private String sectionId;
    private String sectionName;
    private String tableNumber;
    private int capacity;
    private String status = "AVAILABLE"; // AVAILABLE, OCCUPIED, RESERVED, CLEANING, BILL_REQUESTED
    private String assignedWaiterId;
    private String assignedWaiterName;
    private String activeOrderId;
    private Integer guestCount;
    private Instant occupiedSince;
    private String reservationName;
    private String reservationPhone;
    private String reservationTime;
    private String reservedByCustomerId;

    public String getSectionId() { return sectionId; }
    public void setSectionId(String sectionId) { this.sectionId = sectionId; }
    public String getSectionName() { return sectionName; }
    public void setSectionName(String sectionName) { this.sectionName = sectionName; }
    public String getTableNumber() { return tableNumber; }
    public void setTableNumber(String tableNumber) { this.tableNumber = tableNumber; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getAssignedWaiterId() { return assignedWaiterId; }
    public void setAssignedWaiterId(String assignedWaiterId) { this.assignedWaiterId = assignedWaiterId; }
    public String getAssignedWaiterName() { return assignedWaiterName; }
    public void setAssignedWaiterName(String assignedWaiterName) { this.assignedWaiterName = assignedWaiterName; }
    public String getActiveOrderId() { return activeOrderId; }
    public void setActiveOrderId(String activeOrderId) { this.activeOrderId = activeOrderId; }
    public Integer getGuestCount() { return guestCount; }
    public void setGuestCount(Integer guestCount) { this.guestCount = guestCount; }
    public Instant getOccupiedSince() { return occupiedSince; }
    public void setOccupiedSince(Instant occupiedSince) { this.occupiedSince = occupiedSince; }
    public String getReservationName() { return reservationName; }
    public void setReservationName(String reservationName) { this.reservationName = reservationName; }
    public String getReservationPhone() { return reservationPhone; }
    public void setReservationPhone(String reservationPhone) { this.reservationPhone = reservationPhone; }
    public String getReservationTime() { return reservationTime; }
    public void setReservationTime(String reservationTime) { this.reservationTime = reservationTime; }
    public String getReservedByCustomerId() { return reservedByCustomerId; }
    public void setReservedByCustomerId(String reservedByCustomerId) { this.reservedByCustomerId = reservedByCustomerId; }
}
